import { Test } from "@nestjs/testing";
import type { INestApplication } from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import cookieParser from "cookie-parser";
import request from "supertest";

import { AuthModule } from "../src/modules/auth/auth.module.js";
import { EmailDeliveryService } from "../src/modules/auth/email-delivery.service.js";
import { getPrismaClient, disconnectDatabase } from "@algoarenaai/database";
import { ApiExceptionFilter } from "../src/common/filters/api-exception.filter.js";
import { ApiResponseInterceptor } from "../src/common/interceptors/api-response.interceptor.js";
import { createApiValidationPipe } from "../src/common/pipes/api-validation.pipe.js";
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  it,
} from "@jest/globals";
import { randomUUID } from "node:crypto";


const integrationEnabled =
  process.env.AUTH_TEST_DATABASE === "true" &&
  process.env.NODE_ENV !== "production";

const authSuite = integrationEnabled ? describe : describe.skip;

authSuite("Authentication lifecycle (disposable database)", () => {
  let app: INestApplication;
  let verificationToken = "";
  let resetToken = "";
  let email = "";

  const originalPassword = "Initial-test-password-2026!";
  const newPassword = "Updated-test-password-2026!";

  const emailDeliveryMock = {
    sendVerification: async (
      _email: string,
      _displayName: string,
      token: string,
    ) => {
      verificationToken = token;
    },

    sendPasswordReset: async (
      _email: string,
      _displayName: string,
      token: string,
    ) => {
      resetToken = token;
    },
  };

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error(
        "Set DATABASE_URL to a disposable test database before running auth integration tests.",
      );
    }

    const prisma = getPrismaClient();
    email = `day6-${randomUUID()}@example.test`;

    const moduleRef = await Test.createTestingModule({
      imports: [AuthModule],
    })
      .overrideProvider(EmailDeliveryService)
      .useValue(emailDeliveryMock)
      .compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix("api/v1");
    app.use(cookieParser());

    app.useGlobalPipes(createApiValidationPipe());
    app.useGlobalInterceptors(new ApiResponseInterceptor());
    app.useGlobalFilters(
      new ApiExceptionFilter(app.get(HttpAdapterHost)),
    );

    // Fail early if the configured database is unreachable.
    await prisma.$queryRaw`SELECT 1`;

    await app.init();
  });

  afterAll(async () => {
    if (email) {
      const prisma = getPrismaClient();

      await prisma.user.deleteMany({
        where: { email },
      });
    }

    if (app) await app.close();

    await disconnectDatabase();
  });

  it("registers, verifies, signs in, rotates, resets and signs out", async () => {
    // 1. Registration
    const registration = await request(app.getHttpServer())
      .post("/api/v1/auth/register")
      .send({
        displayName: "Day 6 Test",
        email,
        password: originalPassword,
      })
      .expect(200);

    expect(registration.body.success).toBe(true);
    expect(verificationToken).toBeTruthy();

    // An unverified account cannot sign in.
    await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ email, password: originalPassword })
      .expect(403);

    // 2. Verify email
    await request(app.getHttpServer())
      .post("/api/v1/auth/verify-email")
      .send({ token: verificationToken })
      .expect(200);

    // A one-time token cannot be reused.
    await request(app.getHttpServer())
      .post("/api/v1/auth/verify-email")
      .send({ token: verificationToken })
      .expect(400);

    // 3. Login and obtain a cookie.
    const login = await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ email, password: originalPassword })
      .expect(200);

    expect(login.body.data.user.email).toBe(email);
    expect(login.headers["set-cookie"]).toBeDefined();

    const initialCookie = String(login.headers["set-cookie"][0])
      .split(";")[0];

    // 4. Session restore
    const me = await request(app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Cookie", initialCookie)
      .expect(200);

    expect(me.body.data.user.email).toBe(email);
    expect(me.body.data.user.roles).toContain("USER");

    // 5. Session rotation
    const refresh = await request(app.getHttpServer())
      .post("/api/v1/auth/refresh")
      .set("Cookie", initialCookie)
      .expect(200);

    const rotatedCookie = String(refresh.headers["set-cookie"][0])
      .split(";")[0];

    expect(rotatedCookie).not.toBe(initialCookie);

    await request(app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Cookie", initialCookie)
      .expect(401);

    await request(app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Cookie", rotatedCookie)
      .expect(200);

    // 6. Forgot and reset password.
    await request(app.getHttpServer())
      .post("/api/v1/auth/forgot-password")
      .send({ email })
      .expect(200);

    expect(resetToken).toBeTruthy();

    await request(app.getHttpServer())
      .post("/api/v1/auth/reset-password")
      .send({
        token: resetToken,
        newPassword,
      })
      .expect(200);

    // Password reset revokes existing sessions.
    await request(app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Cookie", rotatedCookie)
      .expect(401);

    await request(app.getHttpServer())
      .post("/api/v1/auth/reset-password")
      .send({ token: resetToken, newPassword })
      .expect(400);

    // 7. Old password fails; new password works.
    await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ email, password: originalPassword })
      .expect(401);

    const newLogin = await request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ email, password: newPassword })
      .expect(200);

    const newCookie = String(newLogin.headers["set-cookie"][0])
      .split(";")[0];

    // 8. Logout revokes the current session.
    await request(app.getHttpServer())
      .post("/api/v1/auth/logout")
      .set("Cookie", newCookie)
      .expect(200);

    await request(app.getHttpServer())
      .get("/api/v1/auth/me")
      .set("Cookie", newCookie)
      .expect(401);
  });
});