import request from "supertest";
import app from "../src/app";
import prisma from "../src/config/prisma";

describe("Queue API", () => {
  let token: string;
  let userId: string;
  let organizationId: string;
  let projectId: string;
  let queueId: string;

  const testEmail = `queue_test_${Math.random().toString(36).substring(2, 11)}@example.com`;

  beforeAll(async () => {
    // 1. Create a test user
    const regRes = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Queue User",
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

  it("should create a new queue successfully", async () => {
    const res = await request(app)
      .post("/api/queues")
      .set("Authorization", `Bearer ${token}`)
      .send({
        name: "test-queue",
        projectId,
        priority: 10,
        concurrencyLimit: 4,
        retryPolicy: {
          strategy: "EXPONENTIAL",
          maxRetries: 5,
          delayMs: 2000,
          backoffFactor: 3.0,
        },
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("queue");
    expect(res.body.queue).toHaveProperty("name", "test-queue");
    expect(res.body.queue).toHaveProperty("concurrencyLimit", 4);
    expect(res.body.queue).toHaveProperty("priority", 10);
    expect(res.body.queue.retryPolicy).toHaveProperty("strategy", "EXPONENTIAL");
    queueId = res.body.queue.id;
  });

  it("should list queues for a project", async () => {
    const res = await request(app)
      .get(`/api/queues/project/${projectId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("queues");
    expect(res.body.queues.length).toBeGreaterThan(0);
    expect(res.body.queues[0]).toHaveProperty("id", queueId);
  });

  it("should update queue priority, concurrency and paused status", async () => {
    const res = await request(app)
      .patch(`/api/queues/${queueId}`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        priority: 15,
        concurrencyLimit: 8,
        paused: true,
      });

    expect(res.status).toBe(200);
    expect(res.body.queue).toHaveProperty("priority", 15);
    expect(res.body.queue).toHaveProperty("concurrencyLimit", 8);
    expect(res.body.queue).toHaveProperty("paused", true);
  });

  it("should get queue statistics", async () => {
    const res = await request(app)
      .get(`/api/queues/${queueId}/stats`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("stats");
    expect(res.body.stats).toHaveProperty("QUEUED");
    expect(res.body.stats).toHaveProperty("COMPLETED");
  });

  it("should delete the queue successfully", async () => {
    const res = await request(app)
      .delete(`/api/queues/${queueId}`)
      .set("Authorization", `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("message", "Queue deleted successfully");
  });
});
