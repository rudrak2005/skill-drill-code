import type { Request, Response, NextFunction } from "express";
import {
  requestIdMiddleware,
  type RequestWithId,
} from "./request-id.middleware.js";

describe("requestIdMiddleware", () => {
  let request: Request;
  let response: Response;
  let next: NextFunction;

  beforeEach(() => {
    request = {
      header: jest.fn().mockReturnValue("trace-day5-001"),
      method: "GET",
      path: "/health/ready",
      baseUrl: "/api/v1",
      route: { path: "/health/ready" },
    } as unknown as Request;

    response = {
      statusCode: 200,
      setHeader: jest.fn(),
      on: jest.fn(),
    } as unknown as Response;

    next = jest.fn();
  });

  it("reuses a valid incoming request ID", () => {
    requestIdMiddleware(request, response, next);

    expect((request as RequestWithId).requestId).toBe(
      "trace-day5-001",
    );

    expect(response.setHeader).toHaveBeenCalledWith(
      "X-Request-Id",
      "trace-day5-001",
    );

    expect(next).toHaveBeenCalledTimes(1);
  });

  it("replaces a malformed incoming request ID", () => {
    (request.header as jest.Mock).mockReturnValue("invalid request id!");

    requestIdMiddleware(request, response, next);

    const requestId = (request as RequestWithId).requestId;

    expect(requestId).toMatch(/^[0-9a-f-]{36}$/i);
    expect(response.setHeader).toHaveBeenCalledWith(
      "X-Request-Id",
      requestId,
    );
    expect(next).toHaveBeenCalledTimes(1);
  });
});