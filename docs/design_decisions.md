# Design Decisions & Trade-Offs

This document details the critical architectural choices, trade-offs, and engineering principles implemented in the Distributed Job Scheduler.

---

## 1. Concurrency Control & Atomic Job Claiming

### Problem
In a distributed job scheduler with multiple concurrent worker instances polling the database, avoiding race conditions is crucial. Multiple workers must never claim the same job, which would lead to duplicate execution.

### Solution: `SELECT FOR UPDATE SKIP LOCKED`
We leverage PostgreSQL's native row-level locking feature `FOR UPDATE SKIP LOCKED`.

```sql
UPDATE "Job"
SET status = 'CLAIMED', "workerId" = $1, "startedAt" = NOW()
WHERE id IN (
  SELECT id FROM "Job"
  WHERE status = 'QUEUED' AND "runAt" <= NOW() AND "queueId" = $2
  ORDER BY priority DESC, "runAt" ASC
  LIMIT $3
  FOR UPDATE SKIP LOCKED
)
RETURNING *;
```

#### Why not optimistic locking?
Optimistic concurrency control (e.g., using a `version` column) causes high transaction abort/retry rates under high worker load, wasting database CPU cycles.

#### Why not Redis-based locking?
Redis is excellent for speed but adds infrastructure complexity. If PostgreSQL is already the source of truth, `FOR UPDATE SKIP LOCKED` provides transactional guarantees (ACID) without external coordination services (e.g. Redlock), reducing system moving parts.

---

## 2. Worker Heartbeats & Monitoring

### Heartbeat Mechanism
Workers periodically report their health (every 5 seconds) by writing metric logs to the `WorkerHeartbeat` table and updating their `Worker` record timestamp.

- **CPU Workload**: Measured using `os.loadavg()` relative to CPU core count.
- **RAM Allocation**: Measured dynamically via `os.freemem()` and `os.totalmem()`.
- **Active Jobs**: Reports execution slot saturation (currently running jobs vs maximum concurrency capacity).

### Failure Detection
If a worker goes offline without clean termination (e.g., node crash or network partition), it will stop sending heartbeats. The backend classifies workers with `updatedAt` older than 15 seconds as `OFFLINE`.
*Future Optimization:* A cron sweeper on the backend could automatically identify offline workers, orphan their claimed/running jobs back to `QUEUED` state, and log the reallocation.

---

## 3. Concurrency Limits & Fair Queue Scheduling

### Concurrency Limits
Each queue defines a `concurrencyLimit` to throttle resource consumption (e.g., limits on database connections, API rate limits of third-party vendors).
- During polling, the worker fetches the current count of active jobs for each queue in `CLAIMED` or `RUNNING` states.
- It calculates available slots per queue: `slotsLeft = queue.concurrencyLimit - activeQueueCount`.
- Jobs are only claimed within these limits.

### Priority Scheduling
Queue priorities are sorted by priority weights (higher weights first). Workers claim jobs from higher priority queues before polling lower priority ones, ensuring critical tasks are executed first.
Additionally, within a single queue, jobs are sorted by job-specific `priority` weight and `runAt` timestamp.

---

## 4. Graceful Shutdown & Reliability

### Signal Interception
The worker registers hooks for `SIGINT` and `SIGTERM`. When triggered:
1. Polling loops are immediately stopped, preventing the claim of new jobs.
2. The worker updates its database status to `TERMINATED`.
3. It enters a shutdown loop waiting for active running jobs to finish.
4. A maximum timeout (15 seconds) is enforced. If exceeded, the worker exits, logging the aborted executions, allowing them to be rescheduled later.

---

## 5. Job Lifecycle State Transitions

A clean finite state machine (FSM) governs jobs:
```
  [Immediate Job] ────► QUEUED ─────────┐
                                        ▼
  [Delayed/Cron] ─────► SCHEDULED ──► CLAIMED ──► RUNNING ──► COMPLETED
                                                     │
                                                     ▼
                                                  FAILED (Retry Policy Check)
                                                     │
                             ┌───────────────────────┴───────────────────────┐
                             ▼                                               ▼
                     [Attempts < Max]                                [Attempts >= Max]
                      Reschedule to                                   Promote to Dead
                        SCHEDULED                                    Letter Queue (DLQ)
```

- **Cron Jobs Rescheduling**: Upon successful completion, recurring jobs parse the cron string, calculate the next timestamp, reset `attempts` to 0, and transition back to `SCHEDULED`.
- **Dead Letter Queue (DLQ)**: Protects the system from infinite retry loops on poisoned messages, saving failure context (attempts, reason, payload, timestamp) for manual inspection and retrying.
