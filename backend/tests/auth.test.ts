import request from "supertest";
import app from "../src/app";
import prisma from "../src/config/prisma";

describe("Authentication API", () => {
  const testEmail = `testuser_${Math.random().toString(36).substring(2, 11)}@example.com`;
  const testPassword = "securePassword123";

  afterAll(async () => {
    // Cleanup created users
    await prisma.user.deleteMany({
      where: {
        email: testEmail,
      },
    });
    await prisma.$disconnect();
  });

  it("should register a new user successfully", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Test User",
        email: testEmail,
        password: testPassword,
      });

    expect(res.status).toBe(201);
    expect(res.body).toHaveProperty("user");
    expect(res.body.user).toHaveProperty("email", testEmail);
    expect(res.body.user).not.toHaveProperty("password");
  });

  it("should fail to register a user with an existing email", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({
        name: "Duplicate User",
        email: testEmail,
        password: testPassword,
      });

    expect(res.status).toBe(400);
  });

  it("should login successfully and return a JWT token", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({
        email: testEmail,
        password: testPassword,
      });

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("token");
    expect(res.body).toHaveProperty("user");
    expect(res.body.user).toHaveProperty("email", testEmail);
  });

  it("should fail login with incorrect password", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .send({
        email: testEmail,
        password: "wrongPassword",
      });

    expect(res.status).toBe(401);
  });
});
