import request from "supertest";
import app from "../src/app";
import prisma from "../src/config/prisma";

describe("Job API", () => {
  let token: string;
  let userId: string;
  let organizationId: string;
  let projectId: string;
  let queueId: string;
  let jobId: string;

  const testEmail = `job_test_${Math.random().toString(36).substring(2, 11)}@example.com`;

  beforeAll(async () => {
    // 1. Create a test user
    const regRes = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Job User",
        email: testEmail,
        password: "password123",
      });
    userId = regRes.body.user.id;

    // 2. Login test user
    const loginRes = await request(app)
      .post("/api/auth/login")
      .send({
        email: testEmail,
        password: "password123",
      });
    token = loginRes.body.token;

    // 3. Create organization
    const orgRes = await request(app)
      .post("/api/organizations")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Test Org",
      });
    organizationId = orgRes.body.organization.id;

    // 4. Create project
    const projRes = await request(app)
      .post("/api/projects")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Test Project",
        organizationId,
      });
    projectId = projRes.body.project.id;

    // 5. Create queue
    const queueRes = await request(app)
      .post("/api/queues")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "job-execution-queue",
        projectId,
      });
    queueId = queueRes.body.queue.id;
  });

  afterAll(async () => {
    // Clean up DB cascade
    await prisma.user.deleteMany({
      where: {
        id: userId,
      },
    });
    await prisma.$disconnect();
  });

  it("should create a single immediate job successfully", async () => {
    const res = await request(app)
      .post("/api/jobs")
      .set("Authorization", `Bearer ${token}`)
      .send({
        queueId,
        name: "email",
        payload: { to: "user@example.com", subject: "Welcome" },
        priority: 5,
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("job");
    expect(res.body.job).toHaveProperty("status", "QUEUED");
    expect(res.body.job).toHaveProperty("priority", 5);
    jobId = res.body.job.id;
  });

  it("should create a delayed job successfully", async () => {
    const res = await request(app)
      .post("/api/jobs")
      .set("Authorization", `Bearer ${token}`)
      .send({
        queueId,
        name: "report",
        payload: { userId: "user_999" },
        delayMs: 60000, // 1 minute
      });

    expect(res.status).toBe(201);
    expect(res.body.job).toHaveProperty("status", "SCHEDULED");
    const runAtTime = new Date(res.body.job.runAt).getTime();
    const nowTime = Date.now();
    expect(runAtTime).toBeGreaterThanOrEqual(nowTime + 55000);
  });

  it("should create a recurring cron job successfully", async () => {
    const res = await request(app)
      .post("/api/jobs")
      .set("Authorization", `Bearer ${token}`)
      .send({
        queueId,
        name: "sync",
        payload: { table: "orders" },
        cron: "*/5 * * * *", // every 5 mins
      });

    expect(res.status).toBe(201);
    expect(res.body.job).toHaveProperty("status", "SCHEDULED");
    expect(res.body.job).toHaveProperty("cron", "*/5 * * * *");
  });

  it("should create a batch of jobs successfully", async () => {
    const res = await request(app)
      .post("/api/jobs/batch")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "Test Batch",
        jobs: [
          {
            queueId,
            name: "email",
            payload: { to: "batch1@example.com" },
          },
          {
            queueId,
            name: "email",
            payload: { to: "batch2@example.com" },
          },
        ],
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("batch");
    expect(res.body.batch).toHaveProperty("name", "Test Batch");
    expect(res.body.batch).toHaveProperty("totalJobs", 2);
    expect(res.body).toHaveProperty("jobs");
    expect(res.body.jobs.length).toBe(2);
  });

  it("should list and filter jobs in a queue", async () => {
    const res = await request(app)
      .get("/api/jobs")
      .set("Authorization", `Bearer ${token}`)
      .query({ queueId, status: "QUEUED" });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("jobs");
    expect(res.body.jobs.length).toBeGreaterThan(0);
    expect(res.body.jobs[0]).toHaveProperty("status", "QUEUED");
  });

  it("should retrieve single job details along with logs and executions", async () => {
    const res = await request(app)
      .get(`/api/jobs/${jobId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.job).toHaveProperty("id", jobId);
    expect(res.body.job).toHaveProperty("logs");
    expect(res.body.job).toHaveProperty("executions");
  });

  it("should cancel a queued job", async () => {
    const res = await request(app)
      .post(`/api/jobs/${jobId}/cancel`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.job).toHaveProperty("status", "CANCELLED");
  });

  it("should manually retry a cancelled job", async () => {
    const res = await request(app)
      .post(`/api/jobs/${jobId}/retry`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.job).toHaveProperty("status", "QUEUED");
    expect(res.body.job).toHaveProperty("attempts", 0);
  });
});
