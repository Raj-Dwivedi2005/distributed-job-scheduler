import React, { useState, useEffect, useCallback } from "react";
import {
  Shield,
  Activity,
  Layers,
  Cpu,
  Search,
  Plus,
  RefreshCw,
  LogOut,
  Settings,
  Trash2,
  Play,
  Pause,
  AlertTriangle,
  CheckCircle,
  XCircle,
  User,
  Briefcase
} from "lucide-react";

const API_BASE = "http://localhost:5000/api";

interface UserInfo {
  id: string;
  name: string;
  email: string;
}

interface Organization {
  id: string;
  name: string;
}

interface Project {
  id: string;
  name: string;
}

interface Queue {
  id: string;
  name: string;
  priority: number;
  concurrencyLimit: number;
  paused: boolean;
  retryPolicy?: {
    id: string;
    strategy: string;
    maxRetries: number;
    delayMs: number;
    backoffFactor: number;
  };
}

interface Job {
  id: string;
  name: string;
  status: string;
  priority: number | null;
  runAt: string;
  cron: string | null;
  attempts: number;
  payload: any;
  createdAt: string;
  completedAt: string | null;
  failedAt: string | null;
  error: string | null;
  worker?: { name: string };
  batch?: { name: string };
}

interface WorkerHeartbeat {
  id: string;
  timestamp: string;
  cpuUsage: number;
  memoryUsage: number;
  activeJobsCount: number;
}

interface Worker {
  id: string;
  name: string;
  status: string;
  concurrency: number;
  updatedAt: string;
  heartbeats: WorkerHeartbeat[];
}

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem("token"));
  const [user, setUser] = useState<UserInfo | null>(null);

  // App Layout State
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [organizations, setOrganizations] = useState<Organization[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("");

  // Create Org/Project Modals
  const [newOrgName, setNewOrgName] = useState("");
  const [newProjectName, setNewProjectName] = useState("");

  // Auth Forms
  const [isRegister, setIsRegister] = useState(false);
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");

  // Data States
  const [queues, setQueues] = useState<Queue[]>([]);
  const [queueStats, setQueueStats] = useState<Record<string, any>>({});
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [throughput, setThroughput] = useState<any[]>([]);

  // Job Explorer Filters & Pagination
  const [jobs, setJobs] = useState<Job[]>([]);
  const [jobSearch, setJobSearch] = useState("");
  const [jobStatusFilter, setJobStatusFilter] = useState("");
  const [jobQueueFilter, setJobQueueFilter] = useState("");
  const [jobPage, setJobPage] = useState(1);
  const [jobTotalPages, setJobTotalPages] = useState(1);

  // Queue Modals/Forms
  const [showCreateQueueModal, setShowCreateQueueModal] = useState(false);
  const [newQueueName, setNewQueueName] = useState("");
  const [newQueuePriority, setNewQueuePriority] = useState(1);
  const [newQueueConcurrency, setNewQueueConcurrency] = useState(5);
  const [newQueueStrategy, setNewQueueStrategy] = useState("FIXED");
  const [newQueueMaxRetries, setNewQueueMaxRetries] = useState(3);
  const [newQueueDelayMs, setNewQueueDelayMs] = useState(1000);
  const [newQueueFactor, setNewQueueFactor] = useState(2.0);

  // Edit Queue Concurrency State
  const [editingQueueId, setEditingQueueId] = useState<string | null>(null);
  const [editConcurrency, setEditConcurrency] = useState(5);
  const [editPriority, setEditPriority] = useState(1);

  // Create Job Modal
  const [showCreateJobModal, setShowCreateJobModal] = useState(false);
  const [jobQueueId, setJobQueueId] = useState("");
  const [jobTypeName, setJobTypeName] = useState("email"); // email, report, sync, fail, delay
  const [jobPayload, setJobPayload] = useState("{}");
  const [jobPriority, setJobPriority] = useState("");
  const [jobDelayMs, setJobDelayMs] = useState("");
  const [jobCron, setJobCron] = useState("");

  // Job Details Modal
  const [selectedJob, setSelectedJob] = useState<Job | null>(null);
  const [selectedJobLogs, setSelectedJobLogs] = useState<any[]>([]);
  const [selectedJobExecutions, setSelectedJobExecutions] = useState<any[]>([]);
  const [selectedJobDlq, setSelectedJobDlq] = useState<any | null>(null);

  // Toast notifications
  const [notification, setNotification] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setNotification({ message, type });
    setTimeout(() => setNotification(null), 3000);
  };

  // Helper Headers
  const getHeaders = useCallback(() => {
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  }, [token]);

  // Auth Operations
  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");

    try {
      if (isRegister) {
        const res = await fetch(`${API_BASE}/auth/register`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ name: authName, email: authEmail, password: authPassword }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Registration failed");
        
        // Auto login
        const loginRes = await fetch(`${API_BASE}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: authEmail, password: authPassword }),
        });
        const loginData = await loginRes.json();
        if (!loginRes.ok) throw new Error(loginData.message || "Login failed");

        localStorage.setItem("token", loginData.token);
        setToken(loginData.token);
        setUser(loginData.user);
        showToast("Registered and logged in!");
      } else {
        const res = await fetch(`${API_BASE}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: authEmail, password: authPassword }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.message || "Invalid credentials");

        localStorage.setItem("token", data.token);
        setToken(data.token);
        setUser(data.user);
        showToast("Logged in successfully!");
      }
    } catch (err: any) {
      setAuthError(err.message);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
    setOrganizations([]);
    setProjects([]);
    setSelectedProjectId("");
    setSelectedOrgId("");
  };

  // Fetch initial profile
  useEffect(() => {
    if (!token) return;
    // Simple profile extraction from JWT token or fetch
    // For demo simplicity, since the server doesn't have an explicit /profile endpoint, we extract from token decoded
    try {
      const payload = JSON.parse(atob(token.split(".")[1] || ""));
      setUser({ id: payload.id, email: payload.email, name: payload.name || "User" });
    } catch (e) {
      handleLogout();
    }
  }, [token]);

  // Load Orgs and Projects
  const loadOrgsAndProjects = useCallback(async () => {
    if (!token) return;
    try {
      const orgRes = await fetch(`${API_BASE}/organizations`, { headers: getHeaders() });
      if (orgRes.status === 401) {
        handleLogout();
        return;
      }
      const orgData = await orgRes.json();
      if (orgData.organizations && orgData.organizations.length > 0) {
        setOrganizations(orgData.organizations);
        
        // Use first org
        const activeOrgId = selectedOrgId || orgData.organizations[0].id;
        setSelectedOrgId(activeOrgId);

        const projRes = await fetch(`${API_BASE}/projects/${activeOrgId}`, { headers: getHeaders() });
        const projData = await projRes.json();
        setProjects(projData.projects || []);

        if (projData.projects && projData.projects.length > 0) {
          const activeProjId = selectedProjectId || projData.projects[0].id;
          setSelectedProjectId(activeProjId);
        }
      }
    } catch (err) {
      console.error("Failed to load organizations/projects", err);
    }
  }, [token, selectedOrgId, selectedProjectId, getHeaders]);

  useEffect(() => {
    loadOrgsAndProjects();
  }, [token, selectedOrgId]);

  // Fetch Dashboard Stats and Worker Status
  const fetchDashboardData = useCallback(async () => {
    if (!selectedProjectId) return;
    try {
      // 1. Fetch queues
      const queueRes = await fetch(`${API_BASE}/queues/project/${selectedProjectId}`, { headers: getHeaders() });
      const queueData = await queueRes.json();
      const loadedQueues = queueData.queues || [];
      setQueues(loadedQueues);

      if (loadedQueues.length > 0 && !jobQueueFilter) {
        setJobQueueFilter(loadedQueues[0].id);
      }

      // 2. Fetch stats for each queue
      const statsMap: Record<string, any> = {};
      for (const q of loadedQueues) {
        const statsRes = await fetch(`${API_BASE}/queues/${q.id}/stats`, { headers: getHeaders() });
        if (statsRes.ok) {
          const statsData = await statsRes.json();
          statsMap[q.id] = statsData.stats;
        }
      }
      setQueueStats(statsMap);

      // 3. Fetch workers
      const workerRes = await fetch(`${API_BASE}/workers`, { headers: getHeaders() });
      if (workerRes.ok) {
        const workerData = await workerRes.json();
        setWorkers(workerData.workers || []);
      }

      // 4. Fetch throughput
      const tpRes = await fetch(`${API_BASE}/workers/throughput`, { headers: getHeaders() });
      if (tpRes.ok) {
        const tpData = await tpRes.json();
        setThroughput(tpData.throughput || []);
      }
    } catch (err) {
      console.error("Error fetching dashboard details", err);
    }
  }, [selectedProjectId, getHeaders, jobQueueFilter]);

  // Fetch Jobs Explorer
  const fetchJobs = useCallback(async () => {
    const activeQueueId = jobQueueFilter || (queues[0]?.id);
    if (!activeQueueId) return;

    try {
      const url = new URL(`${API_BASE}/jobs`);
      url.searchParams.append("queueId", activeQueueId);
      url.searchParams.append("page", String(jobPage));
      url.searchParams.append("limit", "10");
      if (jobStatusFilter) url.searchParams.append("status", jobStatusFilter);
      if (jobSearch) url.searchParams.append("search", jobSearch);

      const res = await fetch(url.toString(), { headers: getHeaders() });
      if (res.ok) {
        const data = await res.json();
        setJobs(data.jobs || []);
        setJobTotalPages(data.pagination.totalPages || 1);
      }
    } catch (err) {
      console.error("Error fetching jobs", err);
    }
  }, [jobQueueFilter, queues, jobPage, jobStatusFilter, jobSearch, getHeaders]);

  // Periodic Polling Loop
  useEffect(() => {
    if (!token || !selectedProjectId) return;
    
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 3000);
    return () => clearInterval(interval);
  }, [token, selectedProjectId, fetchDashboardData]);

  // Fetch jobs when dependencies change
  useEffect(() => {
    if (!token || !selectedProjectId) return;
    fetchJobs();
  }, [token, selectedProjectId, jobQueueFilter, jobPage, jobStatusFilter, jobSearch, fetchJobs]);

  // Single Job Details Refresh
  const refreshJobDetails = async (jobId: string) => {
    try {
      const res = await fetch(`${API_BASE}/jobs/${jobId}`, { headers: getHeaders() });
      if (res.ok) {
        const data = await res.json();
        setSelectedJob(data.job);
        setSelectedJobLogs(data.job.logs || []);
        setSelectedJobExecutions(data.job.executions || []);
        setSelectedJobDlq(data.job.dlqEntry);
      }
    } catch (err) {
      console.error("Failed to load job details:", err);
    }
  };

  // Manage Organizations and Projects
  const handleCreateOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName) return;
    try {
      const res = await fetch(`${API_BASE}/organizations`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ name: newOrgName }),
      });
      if (res.ok) {
        showToast("Organization created!");
        setNewOrgName("");
        loadOrgsAndProjects();
      }
    } catch (err) {
      showToast("Error creating organization", "error");
    }
  };

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName || !selectedOrgId) return;
    try {
      const res = await fetch(`${API_BASE}/projects`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({ name: newProjectName, organizationId: selectedOrgId }),
      });
      if (res.ok) {
        showToast("Project created!");
        setNewProjectName("");
        loadOrgsAndProjects();
      }
    } catch (err) {
      showToast("Error creating project", "error");
    }
  };

  // Queue Operations
  const handleCreateQueue = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQueueName || !selectedProjectId) return;

    try {
      const res = await fetch(`${API_BASE}/queues`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify({
          name: newQueueName,
          projectId: selectedProjectId,
          priority: Number(newQueuePriority),
          concurrencyLimit: Number(newQueueConcurrency),
          retryPolicy: {
            strategy: newQueueStrategy,
            maxRetries: Number(newQueueMaxRetries),
            delayMs: Number(newQueueDelayMs),
            backoffFactor: Number(newQueueFactor),
          },
        }),
      });

      const data = await res.json();
      if (res.ok) {
        showToast("Queue created successfully!");
        setShowCreateQueueModal(false);
        setNewQueueName("");
        fetchDashboardData();
      } else {
        showToast(data.message || "Failed to create queue", "error");
      }
    } catch (err) {
      showToast("Error creating queue", "error");
    }
  };

  const handlePauseResumeQueue = async (queueId: string, currentPaused: boolean) => {
    try {
      const res = await fetch(`${API_BASE}/queues/${queueId}`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({ paused: !currentPaused }),
      });
      if (res.ok) {
        showToast(currentPaused ? "Queue Resumed!" : "Queue Paused!");
        fetchDashboardData();
      }
    } catch (err) {
      showToast("Failed to pause/resume queue", "error");
    }
  };

  const handleDeleteQueue = async (queueId: string) => {
    if (!window.confirm("Are you sure you want to delete this queue? All jobs in it will be permanently deleted!")) return;
    try {
      const res = await fetch(`${API_BASE}/queues/${queueId}`, {
        method: "DELETE",
        headers: getHeaders(),
      });
      if (res.ok) {
        showToast("Queue deleted successfully!");
        fetchDashboardData();
      }
    } catch (err) {
      showToast("Failed to delete queue", "error");
    }
  };

  const handleUpdateQueueConfig = async (queueId: string) => {
    try {
      const res = await fetch(`${API_BASE}/queues/${queueId}`, {
        method: "PATCH",
        headers: getHeaders(),
        body: JSON.stringify({
          concurrencyLimit: Number(editConcurrency),
          priority: Number(editPriority),
        }),
      });
      if (res.ok) {
        showToast("Queue settings updated!");
        setEditingQueueId(null);
        fetchDashboardData();
      }
    } catch (err) {
      showToast("Failed to update queue settings", "error");
    }
  };

  // Job Operations
  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    const activeQueueId = jobQueueId || queues[0]?.id;
    if (!activeQueueId) {
      showToast("Please create a queue first", "error");
      return;
    }

    let parsedPayload = {};
    try {
      parsedPayload = JSON.parse(jobPayload);
    } catch (err) {
      showToast("Payload must be valid JSON", "error");
      return;
    }

    try {
      const body: any = {
        queueId: activeQueueId,
        name: jobTypeName,
        payload: parsedPayload,
      };

      if (jobPriority) body.priority = Number(jobPriority);
      if (jobDelayMs) body.delayMs = Number(jobDelayMs);
      if (jobCron) body.cron = jobCron;

      const res = await fetch(`${API_BASE}/jobs`, {
        method: "POST",
        headers: getHeaders(),
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (res.ok) {
        showToast("Job enqueued successfully!");
        setShowCreateJobModal(false);
        setJobPayload("{}");
        setJobPriority("");
        setJobDelayMs("");
        setJobCron("");
        fetchJobs();
      } else {
        showToast(data.message || "Failed to create job", "error");
      }
    } catch (err) {
      showToast("Error creating job", "error");
    }
  };

  const handleCancelJob = async (jobId: string) => {
    try {
      const res = await fetch(`${API_BASE}/jobs/${jobId}/cancel`, {
        method: "POST",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (res.ok) {
        showToast("Job cancelled!");
        refreshJobDetails(jobId);
        fetchJobs();
      } else {
        showToast(data.message || "Failed to cancel job", "error");
      }
    } catch (err) {
      showToast("Error cancelling job", "error");
    }
  };

  const handleRetryJob = async (jobId: string) => {
    try {
      const res = await fetch(`${API_BASE}/jobs/${jobId}/retry`, {
        method: "POST",
        headers: getHeaders(),
      });
      const data = await res.json();
      if (res.ok) {
        showToast("Manual retry scheduled!");
        refreshJobDetails(jobId);
        fetchJobs();
      } else {
        showToast(data.message || "Failed to retry job", "error");
      }
    } catch (err) {
      showToast("Error retrying job", "error");
    }
  };

  // Aggregate Stats for Selected Project
  const getAggregatedStats = () => {
    let queued = 0;
    let running = 0;
    let completed = 0;
    let failed = 0;
    let dlq = 0;
    let throughputLastHour = 0;

    Object.values(queueStats).forEach((stat: any) => {
      queued += stat.QUEUED || 0;
      queued += stat.SCHEDULED || 0;
      running += stat.RUNNING || 0;
      running += stat.CLAIMED || 0;
      completed += stat.COMPLETED || 0;
      failed += stat.FAILED || 0;
      failed += stat.CANCELLED || 0;
      dlq += stat.DLQ || 0;
      throughputLastHour += stat.throughputLastHour || 0;
    });

    return { queued, running, completed, failed, dlq, throughputLastHour };
  };

  const stats = getAggregatedStats();

  // If not authenticated, render Login/Register
  if (!token) {
    return (
      <div className="auth-page">
        <div className="auth-card">
          <div style={{ display: "flex", justifyContent: "center", marginBottom: "24px" }}>
            <div style={{ padding: "12px", background: "rgba(139, 92, 246, 0.1)", borderRadius: "14px" }}>
              <Shield size={40} className="primary-glow" style={{ color: "var(--primary)" }} />
            </div>
          </div>
          <h2 className="logo-text" style={{ fontSize: "1.75rem", textAlign: "center", marginBottom: "8px" }}>
            Antigravity Scheduler
          </h2>
          <p style={{ color: "var(--text-muted)", fontSize: "0.85rem", textAlign: "center", marginBottom: "32px" }}>
            {isRegister ? "Create an account to get started" : "Sign in to manage your distributed jobs"}
          </p>

          {authError && (
            <div style={{ background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.2)", padding: "12px", borderRadius: "8px", marginBottom: "20px", color: "var(--danger)", fontSize: "0.85rem" }}>
              {authError}
            </div>
          )}

          <form onSubmit={handleAuth} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
            {isRegister && (
              <div>
                <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Full Name</label>
                <input
                  type="text"
                  required
                  placeholder="John Doe"
                  className="input-field"
                  value={authName}
                  onChange={(e) => setAuthName(e.target.value)}
                />
              </div>
            )}
            <div>
              <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Email Address</label>
              <input
                type="email"
                required
                placeholder="email@example.com"
                className="input-field"
                value={authEmail}
                onChange={(e) => setAuthEmail(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Password</label>
              <input
                type="password"
                required
                placeholder="••••••••"
                className="input-field"
                value={authPassword}
                onChange={(e) => setAuthPassword(e.target.value)}
              />
            </div>

            <button type="submit" className="btn btn-primary" style={{ marginTop: "12px", padding: "12px" }}>
              {isRegister ? "Create Account" : "Sign In"}
            </button>
          </form>

          <p style={{ textAlign: "center", fontSize: "0.85rem", color: "var(--text-secondary)", marginTop: "24px" }}>
            {isRegister ? "Already have an account?" : "Don't have an account?"}{" "}
            <span
              style={{ color: "var(--primary)", cursor: "pointer", fontWeight: "600" }}
              onClick={() => {
                setIsRegister(!isRegister);
                setAuthError("");
              }}
            >
              {isRegister ? "Sign In" : "Register"}
            </span>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      {/* Toast Notification */}
      {notification && (
        <div style={{
          position: "fixed",
          top: "24px",
          right: "24px",
          zIndex: 300,
          background: notification.type === "success" ? "hsl(142, 72%, 12%)" : "hsl(0, 84%, 12%)",
          border: `1px solid ${notification.type === "success" ? "var(--success)" : "var(--danger)"}`,
          padding: "16px 24px",
          borderRadius: "12px",
          color: notification.type === "success" ? "var(--success)" : "var(--danger)",
          fontWeight: "600",
          boxShadow: "0 10px 25px rgba(0,0,0,0.5)",
          display: "flex",
          alignItems: "center",
          gap: "8px"
        }}>
          {notification.type === "success" ? <CheckCircle size={18} /> : <XCircle size={18} />}
          {notification.message}
        </div>
      )}

      {/* Sidebar */}
      <div className="sidebar">
        <div className="logo-container">
          <div style={{ background: "rgba(139, 92, 246, 0.15)", padding: "8px", borderRadius: "10px" }}>
            <Activity size={22} style={{ color: "var(--primary)" }} />
          </div>
          <span className="logo-text">Antigravity</span>
        </div>

        <div className="project-select-container">
          {/* Org Selector */}
          <div style={{ marginBottom: "12px" }}>
            <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: "4px", textTransform: "uppercase", fontWeight: "700" }}>Organization</label>
            {organizations.length > 0 ? (
              <select
                className="select-field"
                style={{ padding: "8px 12px", fontSize: "0.85rem" }}
                value={selectedOrgId}
                onChange={(e) => {
                  setSelectedOrgId(e.target.value);
                  setSelectedProjectId("");
                }}
              >
                {organizations.map((org) => (
                  <option key={org.id} value={org.id}>{org.name}</option>
                ))}
              </select>
            ) : (
              <form onSubmit={handleCreateOrg} style={{ display: "flex", gap: "6px" }}>
                <input
                  type="text"
                  placeholder="New Org"
                  className="input-field"
                  style={{ padding: "6px 10px", fontSize: "0.8rem" }}
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                />
                <button type="submit" className="btn btn-primary" style={{ padding: "6px 10px" }}><Plus size={16} /></button>
              </form>
            )}
          </div>

          {/* Project Selector */}
          <div>
            <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: "4px", textTransform: "uppercase", fontWeight: "700" }}>Project</label>
            {projects.length > 0 ? (
              <select
                className="select-field"
                style={{ padding: "8px 12px", fontSize: "0.85rem" }}
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
              >
                {projects.map((proj) => (
                  <option key={proj.id} value={proj.id}>{proj.name}</option>
                ))}
              </select>
            ) : (
              selectedOrgId && (
                <form onSubmit={handleCreateProject} style={{ display: "flex", gap: "6px" }}>
                  <input
                    type="text"
                    placeholder="New Project"
                    className="input-field"
                    style={{ padding: "6px 10px", fontSize: "0.8rem" }}
                    value={newProjectName}
                    onChange={(e) => setNewProjectName(e.target.value)}
                  />
                  <button type="submit" className="btn btn-primary" style={{ padding: "6px 10px" }}><Plus size={16} /></button>
                </form>
              )
            )}
          </div>
        </div>

        {/* Navigation Items */}
        <div className="nav-menu">
          <button className={`nav-item ${activeTab === "dashboard" ? "active" : ""}`} onClick={() => setActiveTab("dashboard")}>
            <Activity size={18} />
            <span>Dashboard</span>
          </button>
          <button className={`nav-item ${activeTab === "queues" ? "active" : ""}`} onClick={() => setActiveTab("queues")}>
            <Layers size={18} />
            <span>Job Queues</span>
          </button>
          <button className={`nav-item ${activeTab === "workers" ? "active" : ""}`} onClick={() => setActiveTab("workers")}>
            <Cpu size={18} />
            <span>Workers</span>
          </button>
          <button className={`nav-item ${activeTab === "jobs" ? "active" : ""}`} onClick={() => {
            setActiveTab("jobs");
            if (queues.length > 0 && !jobQueueFilter) {
              setJobQueueFilter(queues[0].id);
            }
          }}>
            <Search size={18} />
            <span>Jobs Explorer</span>
          </button>
        </div>

        {/* Sidebar Footer */}
        <div className="sidebar-footer">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <div style={{ width: "32px", height: "32px", borderRadius: "50%", background: "rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyItems: "center", justifyContent: "center" }}>
                <User size={16} style={{ color: "var(--text-secondary)" }} />
              </div>
              <div style={{ overflow: "hidden", maxWidth: "120px" }}>
                <div style={{ fontSize: "0.85rem", fontWeight: "600", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{user?.name}</div>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", whiteSpace: "nowrap", textOverflow: "ellipsis" }}>{user?.email}</div>
              </div>
            </div>
            <button className="btn btn-secondary" style={{ padding: "8px" }} onClick={handleLogout} title="Sign Out">
              <LogOut size={16} style={{ color: "var(--danger)" }} />
            </button>
          </div>
        </div>
      </div>

      {/* Main Wrapper */}
      <div className="main-wrapper">
        {/* Header */}
        <header className="app-header">
          <div className="page-title" style={{ textTransform: "capitalize" }}>
            {activeTab} Management
          </div>

          <div style={{ display: "flex", gap: "12px" }}>
            {/* Create Org/Project actions if none exist */}
            {organizations.length === 0 && (
              <form onSubmit={handleCreateOrg} style={{ display: "flex", gap: "6px" }}>
                <input
                  type="text"
                  placeholder="Create Org name"
                  className="input-field"
                  style={{ width: "160px", padding: "8px 12px", fontSize: "0.85rem" }}
                  value={newOrgName}
                  onChange={(e) => setNewOrgName(e.target.value)}
                />
                <button type="submit" className="btn btn-primary" style={{ padding: "8px 12px" }}>Create Org</button>
              </form>
            )}

            {organizations.length > 0 && projects.length === 0 && (
              <form onSubmit={handleCreateProject} style={{ display: "flex", gap: "6px" }}>
                <input
                  type="text"
                  placeholder="Create Project name"
                  className="input-field"
                  style={{ width: "160px", padding: "8px 12px", fontSize: "0.85rem" }}
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                />
                <button type="submit" className="btn btn-primary" style={{ padding: "8px 12px" }}>Create Project</button>
              </form>
            )}

            {projects.length > 0 && (
              <>
                <button className="btn btn-secondary" onClick={() => {
                  fetchDashboardData();
                  if (activeTab === "jobs") fetchJobs();
                  showToast("Data refreshed!");
                }}>
                  <RefreshCw size={16} />
                  <span>Refresh</span>
                </button>
                <button className="btn btn-primary" onClick={() => {
                  if (queues.length > 0) {
                    setJobQueueId(queues[0].id);
                  }
                  setShowCreateJobModal(true);
                }}>
                  <Plus size={16} />
                  <span>Enqueue Job</span>
                </button>
              </>
            )}
          </div>
        </header>

        {/* Content Container */}
        <div className="content-container">
          {projects.length === 0 ? (
            <div className="glass-panel" style={{ padding: "48px", textAlign: "center", maxWidth: "600px", margin: "40px auto" }}>
              <Briefcase size={48} style={{ color: "var(--primary)", marginBottom: "16px", opacity: 0.8 }} />
              <h3 style={{ fontSize: "1.5rem", marginBottom: "12px", fontFamily: "var(--font-title)" }}>No projects set up</h3>
              <p style={{ color: "var(--text-secondary)", marginBottom: "24px", lineHeight: "1.6" }}>
                To start enqueuing and processing jobs, you need to create an organization and a project. Use the inputs in the sidebar or header to configure your workspace.
              </p>
            </div>
          ) : (
            <>
              {/* Tab 1: Dashboard Panel */}
              {activeTab === "dashboard" && (
                <div>
                  {/* Stats Grid */}
                  <div className="metrics-grid">
                    <div className="glass-panel metric-card">
                      <div className="metric-label">Active Workers</div>
                      <div className="metric-value">{workers.filter(w => w.status === "ACTIVE").length}</div>
                      <Cpu className="metric-icon" size={48} />
                    </div>
                    <div className="glass-panel metric-card warning">
                      <div className="metric-label">Jobs Claimed / Running</div>
                      <div className="metric-value">{stats.running}</div>
                      <Activity className="metric-icon" size={48} />
                    </div>
                    <div className="glass-panel metric-card success">
                      <div className="metric-label">Completed Jobs</div>
                      <div className="metric-value">{stats.completed}</div>
                      <CheckCircle className="metric-icon" size={48} />
                    </div>
                    <div className="glass-panel metric-card danger">
                      <div className="metric-label">Dead Letter Queue</div>
                      <div className="metric-value">{stats.dlq}</div>
                      <AlertTriangle className="metric-icon" size={48} />
                    </div>
                  </div>

                  {/* Charts & Details */}
                  <div style={{ display: "grid", gridTemplateColumns: "2fr 1fr", gap: "24px", marginBottom: "30px" }}>
                    {/* SVG Throughput Graph */}
                    <div className="glass-panel" style={{ padding: "24px" }}>
                      <h3 style={{ fontFamily: "var(--font-title)", fontSize: "1.1rem", marginBottom: "12px" }}>System Throughput (24 Hrs)</h3>
                      {throughput.length > 0 ? (
                        <div className="svg-chart-container">
                          <svg viewBox="0 0 500 200" width="100%" height="100%">
                            {/* Grid Lines */}
                            <line x1="40" y1="20" x2="480" y2="20" className="svg-chart-grid" />
                            <line x1="40" y1="80" x2="480" y2="80" className="svg-chart-grid" />
                            <line x1="40" y1="140" x2="480" y2="140" className="svg-chart-grid" />
                            <line x1="40" y1="180" x2="480" y2="180" stroke="var(--border-color)" />

                            {/* Generate Line Points */}
                            {(() => {
                              const maxVal = Math.max(1, ...throughput.map(t => Math.max(t.completed, t.failed)));
                              const getX = (index: number) => 40 + (index / (throughput.length - 1)) * 440;
                              const getY = (val: number) => 180 - (val / maxVal) * 150;

                              let completedPoints = "";
                              let failedPoints = "";

                              throughput.forEach((point, i) => {
                                completedPoints += `${getX(i)},${getY(point.completed)} `;
                                failedPoints += `${getX(i)},${getY(point.failed)} `;
                              });

                              return (
                                <>
                                  {/* Completed line */}
                                  <polyline points={completedPoints} fill="none" stroke="var(--success)" strokeWidth="3.5" />
                                  {/* Failed line */}
                                  <polyline points={failedPoints} fill="none" stroke="var(--danger)" strokeWidth="2" strokeDasharray="3" />

                                  {/* X Labels */}
                                  {throughput.filter((_, idx) => idx % 4 === 0).map((t, idx) => {
                                    // Find correct actual index
                                    const actualIdx = throughput.findIndex(tp => tp.timestamp === t.timestamp);
                                    return (
                                      <text key={idx} x={getX(actualIdx)} y="195" fill="var(--text-muted)" fontSize="8" textAnchor="middle">
                                        {t.hour}
                                      </text>
                                    );
                                  })}
                                </>
                              );
                            })()}
                          </svg>
                          <div style={{ display: "flex", gap: "16px", justifyContent: "center", marginTop: "12px", fontSize: "0.8rem" }}>
                            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <span style={{ width: "12px", height: "4px", background: "var(--success)", display: "inline-block" }}></span>
                              Completed Jobs
                            </span>
                            <span style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                              <span style={{ width: "12px", height: "4px", borderTop: "2px dashed var(--danger)", display: "inline-block" }}></span>
                              Failed Jobs
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div style={{ height: "180px", display: "flex", alignItems: "center", justifyContent: "center", color: "var(--text-muted)" }}>
                          No execution data collected in the past 24 hours.
                        </div>
                      )}
                    </div>

                    {/* Queues load overview */}
                    <div className="glass-panel" style={{ padding: "24px", display: "flex", flexDirection: "column" }}>
                      <h3 style={{ fontFamily: "var(--font-title)", fontSize: "1.1rem", marginBottom: "16px" }}>Queues Status</h3>
                      <div style={{ display: "flex", flexDirection: "column", gap: "14px", flexGrow: 1, overflowY: "auto", maxHeight: "200px" }}>
                        {queues.length > 0 ? (
                          queues.map((q) => {
                            const stat = queueStats[q.id] || {};
                            const active = (stat.RUNNING || 0) + (stat.CLAIMED || 0);
                            const total = active + (stat.QUEUED || 0) + (stat.SCHEDULED || 0) + (stat.FAILED || 0) + (stat.COMPLETED || 0);
                            const percent = total > 0 ? (active / q.concurrencyLimit) * 100 : 0;

                            return (
                              <div key={q.id}>
                                <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem", marginBottom: "4px" }}>
                                  <span style={{ fontWeight: "600" }}>{q.name}</span>
                                  <span style={{ color: "var(--text-secondary)" }}>
                                    {active}/{q.concurrencyLimit} Running ({stat.QUEUED || 0} queued)
                                  </span>
                                </div>
                                <div className="progress-bar-container" style={{ height: "6px" }}>
                                  <div
                                    className="progress-bar-fill"
                                    style={{
                                      width: `${Math.min(100, percent)}%`,
                                      background: q.paused ? "var(--text-muted)" : "linear-gradient(90deg, var(--primary), var(--secondary))"
                                    }}
                                  ></div>
                                </div>
                              </div>
                            );
                          })
                        ) : (
                          <div style={{ textAlign: "center", margin: "auto", color: "var(--text-muted)", fontSize: "0.85rem" }}>
                            No queues configured.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Queues Summary cards */}
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "16px" }}>
                    <h3 style={{ fontFamily: "var(--font-title)", fontSize: "1.25rem" }}>Job Queues ({queues.length})</h3>
                    <button className="btn btn-secondary" style={{ padding: "8px 12px" }} onClick={() => setShowCreateQueueModal(true)}>
                      <Plus size={16} />
                      <span>Create Queue</span>
                    </button>
                  </div>

                  {queues.length === 0 ? (
                    <div className="glass-panel" style={{ padding: "40px", textAlign: "center", color: "var(--text-secondary)" }}>
                      Create a queue using the button above to begin scheduling background jobs.
                    </div>
                  ) : (
                    <div className="queues-grid" style={{ marginTop: "0" }}>
                      {queues.map((q) => {
                        const stat = queueStats[q.id] || {};
                        return (
                          <div key={q.id} className="glass-panel queue-card">
                            <div className="queue-card-header">
                              <div>
                                <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                                  <span className="queue-name">{q.name}</span>
                                  {q.paused && <span className="badge badge-cancelled" style={{ fontSize: "0.6rem", padding: "2px 6px" }}>Paused</span>}
                                </div>
                                <div style={{ fontSize: "0.8rem", color: "var(--text-muted)", marginTop: "4px" }}>
                                  Priority: Weight {q.priority}
                                </div>
                              </div>
                              <div style={{ display: "flex", gap: "6px" }}>
                                <button className="btn btn-secondary" style={{ padding: "6px" }} onClick={() => handlePauseResumeQueue(q.id, q.paused)} title={q.paused ? "Resume Queue" : "Pause Queue"}>
                                  {q.paused ? <Play size={14} style={{ color: "var(--success)" }} /> : <Pause size={14} style={{ color: "var(--warning)" }} />}
                                </button>
                                <button className="btn btn-secondary" style={{ padding: "6px" }} onClick={() => {
                                  setEditingQueueId(q.id);
                                  setEditConcurrency(q.concurrencyLimit);
                                  setEditPriority(q.priority);
                                }} title="Queue Config">
                                  <Settings size={14} />
                                </button>
                              </div>
                            </div>

                            {/* Queue stats list */}
                            <div className="queue-metrics-list">
                              <div className="queue-metric-item">
                                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Queued / Scheduled</div>
                                <div className="queue-metric-val">{(stat.QUEUED || 0) + (stat.SCHEDULED || 0)}</div>
                              </div>
                              <div className="queue-metric-item">
                                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Active Running</div>
                                <div className="queue-metric-val">{(stat.RUNNING || 0) + (stat.CLAIMED || 0)}</div>
                              </div>
                              <div className="queue-metric-item">
                                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>Completed</div>
                                <div className="queue-metric-val" style={{ color: "var(--success)" }}>{stat.COMPLETED || 0}</div>
                              </div>
                              <div className="queue-metric-item">
                                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>DLQ Failed</div>
                                <div className="queue-metric-val" style={{ color: "var(--danger)" }}>{stat.DLQ || 0}</div>
                              </div>
                            </div>

                            <div style={{ display: "flex", justifySelf: "flex-end", justifyContent: "space-between", alignItems: "center", fontSize: "0.8rem", color: "var(--text-muted)", borderTop: "1px solid var(--border-color)", paddingTop: "12px" }}>
                              <span>Limit: {q.concurrencyLimit} active jobs</span>
                              <span>Avg Duration: {Math.round(stat.avgDurationMs || 0)}ms</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 2: Queues Panel */}
              {activeTab === "queues" && (
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
                    <div>
                      <h3 style={{ fontFamily: "var(--font-title)", fontSize: "1.25rem" }}>Configure Job Queues</h3>
                      <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginTop: "4px" }}>
                        Queues manage execution schedules, concurrency limits, and retry delay configurations.
                      </p>
                    </div>
                    <button className="btn btn-primary" onClick={() => setShowCreateQueueModal(true)}>
                      <Plus size={16} />
                      <span>Create Queue</span>
                    </button>
                  </div>

                  {queues.length === 0 ? (
                    <div className="glass-panel" style={{ padding: "40px", textAlign: "center", color: "var(--text-secondary)" }}>
                      No queues configured yet.
                    </div>
                  ) : (
                    <div className="table-wrapper glass-panel">
                      <table className="custom-table">
                        <thead>
                          <tr>
                            <th>Queue Name</th>
                            <th>Priority Weight</th>
                            <th>Concurrency Capacity</th>
                            <th>Status</th>
                            <th>Retry Policy Settings</th>
                            <th style={{ textAlign: "right" }}>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {queues.map((q) => (
                            <tr key={q.id}>
                              <td>
                                <div style={{ fontWeight: "600", fontSize: "0.95rem" }}>{q.name}</div>
                                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "2px" }}>ID: {q.id}</div>
                              </td>
                              <td>
                                {editingQueueId === q.id ? (
                                  <input
                                    type="number"
                                    className="input-field"
                                    style={{ width: "70px", padding: "6px" }}
                                    value={editPriority}
                                    onChange={(e) => setEditPriority(Number(e.target.value))}
                                  />
                                ) : (
                                  <span>{q.priority}</span>
                                )}
                              </td>
                              <td>
                                {editingQueueId === q.id ? (
                                  <input
                                    type="number"
                                    className="input-field"
                                    style={{ width: "70px", padding: "6px" }}
                                    value={editConcurrency}
                                    onChange={(e) => setEditConcurrency(Number(e.target.value))}
                                  />
                                ) : (
                                  <span>{q.concurrencyLimit} active max</span>
                                )}
                              </td>
                              <td>
                                <span className={`badge ${q.paused ? "badge-cancelled" : "badge-running"}`}>
                                  {q.paused ? "PAUSED" : "ACTIVE"}
                                </span>
                              </td>
                              <td>
                                {q.retryPolicy ? (
                                  <div style={{ fontSize: "0.8rem" }}>
                                    <div>Strategy: <strong style={{ color: "var(--primary)" }}>{q.retryPolicy.strategy}</strong></div>
                                    <div style={{ color: "var(--text-secondary)", marginTop: "2px" }}>
                                      Max Retries: {q.retryPolicy.maxRetries} | Delay: {q.retryPolicy.delayMs}ms
                                    </div>
                                  </div>
                                ) : (
                                  <span style={{ color: "var(--text-muted)", fontSize: "0.8rem" }}>System Default (3 retries, FIXED)</span>
                                )}
                              </td>
                              <td style={{ textAlign: "right" }}>
                                <div style={{ display: "flex", gap: "8px", justifyContent: "flex-end" }}>
                                  {editingQueueId === q.id ? (
                                    <>
                                      <button className="btn btn-primary" style={{ padding: "6px 12px", fontSize: "0.8rem" }} onClick={() => handleUpdateQueueConfig(q.id)}>
                                        Save
                                      </button>
                                      <button className="btn btn-secondary" style={{ padding: "6px 12px", fontSize: "0.8rem" }} onClick={() => setEditingQueueId(null)}>
                                        Cancel
                                      </button>
                                    </>
                                  ) : (
                                    <>
                                      <button className="btn btn-secondary" style={{ padding: "8px" }} onClick={() => handlePauseResumeQueue(q.id, q.paused)} title={q.paused ? "Resume Queue" : "Pause Queue"}>
                                        {q.paused ? <Play size={14} style={{ color: "var(--success)" }} /> : <Pause size={14} style={{ color: "var(--warning)" }} />}
                                      </button>
                                      <button className="btn btn-secondary" style={{ padding: "8px" }} onClick={() => {
                                        setEditingQueueId(q.id);
                                        setEditConcurrency(q.concurrencyLimit);
                                        setEditPriority(q.priority);
                                      }}>
                                        <Settings size={14} />
                                      </button>
                                      <button className="btn btn-danger" style={{ padding: "8px" }} onClick={() => handleDeleteQueue(q.id)}>
                                        <Trash2 size={14} />
                                      </button>
                                    </>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: Workers Panel */}
              {activeTab === "workers" && (
                <div>
                  <h3 style={{ fontFamily: "var(--font-title)", fontSize: "1.25rem", marginBottom: "6px" }}>Active Workers ({workers.length})</h3>
                  <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", marginBottom: "20px" }}>
                    Worker nodes pool and claim tasks concurrently. Under graceful shutdown, workers wait for claims to terminate cleanly.
                  </p>

                  {workers.length === 0 ? (
                    <div className="glass-panel" style={{ padding: "40px", textAlign: "center", color: "var(--text-secondary)" }}>
                      No worker instances currently active. Ensure your worker service is running.
                    </div>
                  ) : (
                    <div className="workers-grid">
                      {workers.map((w) => {
                        const latestHb = w.heartbeats[0];
                        const isOffline = w.status === "TERMINATED" || (Date.now() - new Date(w.updatedAt).getTime() > 15000);
                        
                        return (
                          <div key={w.id} className="glass-panel worker-card">
                            <div className="worker-card-header">
                              <div>
                                <div style={{ fontWeight: "700", fontSize: "1.1rem", fontFamily: "var(--font-title)" }}>{w.name}</div>
                                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "2px" }}>Updated: {new Date(w.updatedAt).toLocaleTimeString()}</div>
                              </div>
                              <span className={`badge ${isOffline ? "badge-cancelled" : "badge-running"}`}>
                                {isOffline ? "OFFLINE" : "ACTIVE"}
                              </span>
                            </div>

                            {/* CPU usage bar */}
                            <div className="worker-stats-row">
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem" }}>
                                <span style={{ color: "var(--text-secondary)" }}>CPU Workload</span>
                                <span style={{ fontWeight: "600" }}>{latestHb ? Math.round(latestHb.cpuUsage) : 0}%</span>
                              </div>
                              <div className="progress-bar-container">
                                <div
                                  className="progress-bar-fill"
                                  style={{
                                    width: `${latestHb ? latestHb.cpuUsage : 0}%`,
                                    background: isOffline ? "var(--text-muted)" : "linear-gradient(90deg, var(--primary), var(--secondary))"
                                  }}
                                ></div>
                              </div>
                            </div>

                            {/* Memory usage bar */}
                            <div className="worker-stats-row">
                              <div style={{ display: "flex", justifyContent: "space-between", fontSize: "0.85rem" }}>
                                <span style={{ color: "var(--text-secondary)" }}>RAM Allocation</span>
                                <span style={{ fontWeight: "600" }}>{latestHb ? Math.round(latestHb.memoryUsage) : 0}%</span>
                              </div>
                              <div className="progress-bar-container">
                                <div
                                  className="progress-bar-fill"
                                  style={{
                                    width: `${latestHb ? latestHb.memoryUsage : 0}%`,
                                    background: isOffline ? "var(--text-muted)" : "linear-gradient(90deg, var(--primary), var(--secondary))"
                                  }}
                                ></div>
                              </div>
                            </div>

                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "20px", borderTop: "1px solid var(--border-color)", paddingTop: "12px", fontSize: "0.85rem" }}>
                              <span style={{ color: "var(--text-secondary)" }}>Active Jobs</span>
                              <strong style={{ fontSize: "1.1rem" }}>{latestHb ? latestHb.activeJobsCount : 0} / {w.concurrency}</strong>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Tab 4: Jobs Explorer Panel */}
              {activeTab === "jobs" && (
                <div>
                  {/* Filter Toolbar */}
                  <div className="glass-panel" style={{ padding: "20px", marginBottom: "24px", display: "flex", gap: "16px", flexWrap: "wrap", alignItems: "center" }}>
                    <div style={{ flexGrow: 1, minWidth: "200px" }}>
                      <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: "6px", fontWeight: "700" }}>Queue Filter</label>
                      <select
                        className="select-field"
                        value={jobQueueFilter}
                        onChange={(e) => {
                          setJobQueueFilter(e.target.value);
                          setJobPage(1);
                        }}
                      >
                        {queues.map((q) => (
                          <option key={q.id} value={q.id}>{q.name}</option>
                        ))}
                      </select>
                    </div>

                    <div style={{ width: "160px" }}>
                      <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: "6px", fontWeight: "700" }}>Status</label>
                      <select
                        className="select-field"
                        value={jobStatusFilter}
                        onChange={(e) => {
                          setJobStatusFilter(e.target.value);
                          setJobPage(1);
                        }}
                      >
                        <option value="">All Statuses</option>
                        <option value="QUEUED">Queued</option>
                        <option value="SCHEDULED">Scheduled</option>
                        <option value="CLAIMED">Claimed</option>
                        <option value="RUNNING">Running</option>
                        <option value="COMPLETED">Completed</option>
                        <option value="FAILED">Failed</option>
                        <option value="CANCELLED">Cancelled</option>
                      </select>
                    </div>

                    <div style={{ flexGrow: 2, minWidth: "240px" }}>
                      <label style={{ fontSize: "0.75rem", color: "var(--text-muted)", display: "block", marginBottom: "6px", fontWeight: "700" }}>Search Jobs</label>
                      <input
                        type="text"
                        placeholder="Search type name, error output..."
                        className="input-field"
                        value={jobSearch}
                        onChange={(e) => {
                          setJobSearch(e.target.value);
                          setJobPage(1);
                        }}
                      />
                    </div>
                  </div>

                  {/* Jobs list table */}
                  {jobs.length === 0 ? (
                    <div className="glass-panel" style={{ padding: "40px", textAlign: "center", color: "var(--text-secondary)" }}>
                      No jobs enqueued or found for this selection.
                    </div>
                  ) : (
                    <div>
                      <div className="table-wrapper glass-panel">
                        <table className="custom-table">
                          <thead>
                            <tr>
                              <th>Job ID</th>
                              <th>Job Name</th>
                              <th>Status</th>
                              <th>Priority</th>
                              <th>Next run / scheduled time</th>
                              <th>Attempts</th>
                              <th>Worker Assignment</th>
                              <th style={{ textAlign: "right" }}>Actions</th>
                            </tr>
                          </thead>
                          <tbody>
                            {jobs.map((j) => (
                              <tr key={j.id} style={{ cursor: "pointer" }} onClick={() => {
                                setSelectedJob(j);
                                refreshJobDetails(j.id);
                              }}>
                                <td style={{ fontFamily: "var(--font-mono)", fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                                  {j.id}
                                </td>
                                <td>
                                  <div style={{ fontWeight: "600" }}>{j.name}</div>
                                  {j.batch && <div style={{ fontSize: "0.75rem", color: "var(--primary)", marginTop: "2px" }}>Batch: {j.batch.name}</div>}
                                </td>
                                <td>
                                  <span className={`badge badge-${j.status.toLowerCase()}`}>
                                    {j.status}
                                  </span>
                                </td>
                                <td>{j.priority !== null ? j.priority : <span style={{ color: "var(--text-muted)" }}>-</span>}</td>
                                <td style={{ fontSize: "0.85rem" }}>
                                  {new Date(j.runAt).toLocaleString()}
                                  {j.cron && <div style={{ fontSize: "0.75rem", color: "var(--warning)", marginTop: "2px" }}>Cron: {j.cron}</div>}
                                </td>
                                <td>{j.attempts}</td>
                                <td style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>
                                  {j.worker?.name || <span style={{ color: "var(--text-muted)" }}>Unassigned</span>}
                                </td>
                                <td style={{ textAlign: "right" }} onClick={(e) => e.stopPropagation()}>
                                  <div style={{ display: "flex", gap: "6px", justifyContent: "flex-end" }}>
                                    {(j.status === "FAILED" || j.status === "CANCELLED") && (
                                      <button className="btn btn-secondary" style={{ padding: "6px 10px", fontSize: "0.8rem" }} onClick={() => handleRetryJob(j.id)}>
                                        <Play size={12} style={{ color: "var(--success)" }} /> Retry
                                      </button>
                                    )}
                                    {(j.status === "QUEUED" || j.status === "SCHEDULED" || j.status === "CLAIMED") && (
                                      <button className="btn btn-danger" style={{ padding: "6px 10px", fontSize: "0.8rem" }} onClick={() => handleCancelJob(j.id)}>
                                        Cancel
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      {/* Pagination Controls */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "20px" }}>
                        <span style={{ fontSize: "0.85rem", color: "var(--text-secondary)" }}>Page {jobPage} of {jobTotalPages}</span>
                        <div style={{ display: "flex", gap: "8px" }}>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: "8px 16px" }}
                            disabled={jobPage === 1}
                            onClick={() => setJobPage(Math.max(1, jobPage - 1))}
                          >
                            Prev
                          </button>
                          <button
                            className="btn btn-secondary"
                            style={{ padding: "8px 16px" }}
                            disabled={jobPage === jobTotalPages}
                            onClick={() => setJobPage(Math.min(jobTotalPages, jobPage + 1))}
                          >
                            Next
                          </button>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* MODAL 1: CREATE QUEUE MODAL */}
      {showCreateQueueModal && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel">
            <div className="modal-header">
              <h3 style={{ fontFamily: "var(--font-title)", fontSize: "1.25rem" }}>Create New Job Queue</h3>
              <button className="btn btn-secondary" style={{ padding: "6px" }} onClick={() => setShowCreateQueueModal(false)}><XCircle size={18} /></button>
            </div>
            <form onSubmit={handleCreateQueue} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div>
                <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Queue Identifier Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. email-delivery-queue"
                  className="input-field"
                  value={newQueueName}
                  onChange={(e) => setNewQueueName(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div>
                  <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Priority Weight (Higher is checked first)</label>
                  <input
                    type="number"
                    min="1"
                    className="input-field"
                    value={newQueuePriority}
                    onChange={(e) => setNewQueuePriority(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Concurrency Limit</label>
                  <input
                    type="number"
                    min="1"
                    className="input-field"
                    value={newQueueConcurrency}
                    onChange={(e) => setNewQueueConcurrency(Number(e.target.value))}
                  />
                </div>
              </div>

              <div style={{ borderTop: "1px solid var(--border-color)", paddingTop: "16px", marginTop: "8px" }}>
                <h4 style={{ fontFamily: "var(--font-title)", fontSize: "1rem", marginBottom: "12px", color: "var(--primary)" }}>Retry Policy Configuration</h4>
                
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" }}>
                  <div>
                    <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Delay Strategy</label>
                    <select
                      className="select-field"
                      value={newQueueStrategy}
                      onChange={(e) => setNewQueueStrategy(e.target.value)}
                    >
                      <option value="FIXED">Fixed Interval Delay</option>
                      <option value="LINEAR">Linear Backoff</option>
                      <option value="EXPONENTIAL">Exponential Backoff</option>
                    </select>
                  </div>
                  <div>
                    <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Max Retries Before DLQ</label>
                    <input
                      type="number"
                      min="1"
                      className="input-field"
                      value={newQueueMaxRetries}
                      onChange={(e) => setNewQueueMaxRetries(Number(e.target.value))}
                    />
                  </div>
                </div>

                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                  <div>
                    <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Base Delay Time (ms)</label>
                    <input
                      type="number"
                      min="100"
                      step="100"
                      className="input-field"
                      value={newQueueDelayMs}
                      onChange={(e) => setNewQueueDelayMs(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Backoff Factor (Exponential)</label>
                    <input
                      type="number"
                      min="1.1"
                      step="0.1"
                      className="input-field"
                      value={newQueueFactor}
                      onChange={(e) => setNewQueueFactor(parseFloat(e.target.value))}
                      disabled={newQueueStrategy !== "EXPONENTIAL"}
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "16px" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateQueueModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Create Queue</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: ENQUEUE JOB MODAL */}
      {showCreateJobModal && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel">
            <div className="modal-header">
              <h3 style={{ fontFamily: "var(--font-title)", fontSize: "1.25rem" }}>Enqueue Background Job</h3>
              <button className="btn btn-secondary" style={{ padding: "6px" }} onClick={() => setShowCreateJobModal(false)}><XCircle size={18} /></button>
            </div>
            <form onSubmit={handleCreateJob} style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div>
                  <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Select Queue</label>
                  <select
                    className="select-field"
                    value={jobQueueId}
                    onChange={(e) => setJobQueueId(e.target.value)}
                  >
                    {queues.map((q) => (
                      <option key={q.id} value={q.id}>{q.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Job Task Type</label>
                  <select
                    className="select-field"
                    value={jobTypeName}
                    onChange={(e) => setJobTypeName(e.target.value)}
                  >
                    <option value="email">Mock Email Service (email)</option>
                    <option value="report">PDF Report Builder (report)</option>
                    <option value="sync">DB Sync Handler (sync)</option>
                    <option value="fail">Failing Execution test (fail)</option>
                    <option value="delay">Thread sleep latency simulator (delay)</option>
                  </select>
                </div>
              </div>

              <div>
                <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Payload (JSON format)</label>
                <textarea
                  className="input-field"
                  style={{ fontFamily: "var(--font-mono)", fontSize: "0.85rem", minHeight: "80px", resize: "vertical" }}
                  value={jobPayload}
                  onChange={(e) => setJobPayload(e.target.value)}
                />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px" }}>
                <div>
                  <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Job Specific Priority (Optional)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Inherit Queue default"
                    className="input-field"
                    value={jobPriority}
                    onChange={(e) => setJobPriority(e.target.value)}
                  />
                </div>
                <div>
                  <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Trigger Delay (ms, Optional)</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Run immediately"
                    className="input-field"
                    value={jobDelayMs}
                    onChange={(e) => setJobDelayMs(e.target.value)}
                    disabled={!!jobCron}
                  />
                </div>
              </div>

              <div>
                <label style={{ fontSize: "0.8rem", color: "var(--text-secondary)", display: "block", marginBottom: "6px" }}>Cron Expression (Optional - For Recurring Jobs)</label>
                <input
                  type="text"
                  placeholder="e.g. */5 * * * * (Every 5 mins)"
                  className="input-field"
                  value={jobCron}
                  onChange={(e) => setJobCron(e.target.value)}
                  disabled={!!jobDelayMs}
                />
              </div>

              <div style={{ display: "flex", gap: "12px", justifyContent: "flex-end", marginTop: "16px" }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowCreateJobModal(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Enqueue Job</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: JOB DETAILS & HISTORY MODAL */}
      {selectedJob && (
        <div className="modal-overlay">
          <div className="modal-content glass-panel" style={{ maxWidth: "780px" }}>
            <div className="modal-header">
              <div>
                <h3 style={{ fontFamily: "var(--font-title)", fontSize: "1.25rem", display: "flex", alignItems: "center", gap: "8px" }}>
                  <span>Job Details & Execution Logs</span>
                  <span className={`badge badge-${selectedJob.status.toLowerCase()}`} style={{ fontSize: "0.7rem" }}>
                    {selectedJob.status}
                  </span>
                </h3>
                <div style={{ fontSize: "0.75rem", color: "var(--text-muted)", marginTop: "4px", fontFamily: "var(--font-mono)" }}>
                  ID: {selectedJob.id}
                </div>
              </div>
              <button className="btn btn-secondary" style={{ padding: "6px" }} onClick={() => setSelectedJob(null)}><XCircle size={18} /></button>
            </div>

            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "20px", marginBottom: "20px" }}>
              <div>
                <h4 style={{ fontSize: "0.85rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700", marginBottom: "6px" }}>Static Metadata</h4>
                <div style={{ display: "flex", flexDirection: "column", gap: "8px", fontSize: "0.85rem" }}>
                  <div>Task Type: <strong style={{ color: "var(--primary)" }}>{selectedJob.name}</strong></div>
                  <div>Attempts count: <strong>{selectedJob.attempts}</strong></div>
                  <div>Scheduled to run at: <strong>{new Date(selectedJob.runAt).toLocaleString()}</strong></div>
                  {selectedJob.cron && <div>Cron schedule: <strong style={{ color: "var(--warning)" }}>{selectedJob.cron}</strong></div>}
                </div>
              </div>

              <div>
                <h4 style={{ fontSize: "0.85rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700", marginBottom: "6px" }}>Job Parameters Payload</h4>
                <pre style={{
                  background: "rgba(0, 0, 0, 0.4)",
                  border: "1px solid var(--border-color)",
                  borderRadius: "8px",
                  padding: "10px",
                  fontSize: "0.8rem",
                  fontFamily: "var(--font-mono)",
                  maxHeight: "90px",
                  overflowY: "auto"
                }}>
                  {JSON.stringify(selectedJob.payload, null, 2)}
                </pre>
              </div>
            </div>

            {/* DLQ Entry info if exists */}
            {selectedJobDlq && (
              <div style={{ background: "rgba(239, 68, 68, 0.08)", border: "1px solid rgba(239, 68, 68, 0.25)", padding: "16px", borderRadius: "10px", marginBottom: "20px" }}>
                <div style={{ display: "flex", alignItems: "center", gap: "8px", color: "var(--danger)", fontWeight: "600", fontSize: "0.9rem", marginBottom: "6px" }}>
                  <AlertTriangle size={16} />
                  Dead Letter Queue Entry
                </div>
                <div style={{ fontSize: "0.85rem", color: "var(--text-primary)" }}>
                  Failed permanently at: <strong>{new Date(selectedJobDlq.failedAt).toLocaleString()}</strong>
                </div>
                <div style={{ fontSize: "0.85rem", color: "var(--text-secondary)", marginTop: "4px" }}>
                  Reason: <code style={{ color: "var(--danger)", fontFamily: "var(--font-mono)" }}>{selectedJobDlq.reason}</code>
                </div>
              </div>
            )}

            {/* Execution logs */}
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <h4 style={{ fontSize: "0.85rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700" }}>Raw Execution Console logs</h4>
                <button className="btn btn-secondary" style={{ padding: "4px 8px", fontSize: "0.75rem" }} onClick={() => refreshJobDetails(selectedJob.id)}>
                  <RefreshCw size={10} /> Refresh Logs
                </button>
              </div>
              
              <div className="log-viewer">
                {selectedJobLogs.length > 0 ? (
                  selectedJobLogs.map((log) => (
                    <div key={log.id} className={`log-entry ${log.level}`}>
                      [{new Date(log.timestamp).toLocaleTimeString()}] [{log.level}] {log.message}
                    </div>
                  ))
                ) : (
                  <div style={{ color: "var(--text-muted)", fontStyle: "italic" }}>No logs generated yet.</div>
                )}
              </div>
            </div>

            {/* Executions Attempts History */}
            <div style={{ marginTop: "24px" }}>
              <h4 style={{ fontSize: "0.85rem", color: "var(--text-muted)", textTransform: "uppercase", fontWeight: "700", marginBottom: "10px" }}>Execution Attempts History</h4>
              {selectedJobExecutions.length > 0 ? (
                <div className="table-wrapper">
                  <table className="custom-table" style={{ fontSize: "0.8rem" }}>
                    <thead>
                      <tr>
                        <th>Attempt</th>
                        <th>Worker</th>
                        <th>Started At</th>
                        <th>Duration</th>
                        <th>Status</th>
                        <th>Error Output</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedJobExecutions.map((exec) => (
                        <tr key={exec.id}>
                          <td>{exec.attempt}</td>
                          <td>{exec.worker?.name || "Unassigned"}</td>
                          <td>{new Date(exec.startedAt).toLocaleString()}</td>
                          <td>{exec.durationMs ? `${exec.durationMs}ms` : "-"}</td>
                          <td>
                            <span className={`badge badge-${exec.status.toLowerCase()}`} style={{ fontSize: "0.65rem", padding: "2px 6px" }}>
                              {exec.status}
                            </span>
                          </td>
                          <td style={{ color: "var(--danger)", fontFamily: "var(--font-mono)", maxWidth: "200px", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }} title={exec.error || ""}>
                            {exec.error || "-"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div style={{ color: "var(--text-muted)", fontStyle: "italic", fontSize: "0.85rem" }}>No executions run yet.</div>
              )}
            </div>

            {/* Modal Actions */}
            <div style={{ display: "flex", gap: "12px", justifyContent: "space-between", marginTop: "32px", borderTop: "1px solid var(--border-color)", paddingTop: "20px" }}>
              <div>
                {(selectedJob.status === "FAILED" || selectedJob.status === "CANCELLED") && (
                  <button className="btn btn-primary" onClick={() => handleRetryJob(selectedJob.id)}>
                    <Play size={14} /> Manually Retry Job
                  </button>
                )}
                {(selectedJob.status === "QUEUED" || selectedJob.status === "SCHEDULED" || selectedJob.status === "CLAIMED" || selectedJob.status === "RUNNING") && (
                  <button className="btn btn-danger" onClick={() => handleCancelJob(selectedJob.id)}>
                    Cancel Execution
                  </button>
                )}
              </div>
              <button className="btn btn-secondary" onClick={() => setSelectedJob(null)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
