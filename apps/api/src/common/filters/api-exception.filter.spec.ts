import {
  ArgumentsHost,
  BadRequestException,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { HttpAdapterHost } from "@nestjs/core";
import { ApiExceptionFilter } from "./api-exception.filter.js";

describe("ApiExceptionFilter", () => {
  const reply = jest.fn();

  const filter = new ApiExceptionFilter({
    httpAdapter: { reply },
  } as unknown as HttpAdapterHost);

  const response = {};
  const request = { requestId: "day5-test-001" };

  const host = {
    switchToHttp: () => ({
      getRequest: () => request,
      getResponse: () => response,
    }),
  } as unknown as ArgumentsHost;

  beforeEach(() => {
    reply.mockClear();
    jest.spyOn(console, "warn").mockImplementation(() => undefined);
    jest.spyOn(console, "error").mockImplementation(() => undefined);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("formats validation errors consistently", () => {
    const exception = new BadRequestException({
      code: "VALIDATION_ERROR",
      message: "Request validation failed.",
      details: ["email: must be an email address"],
    });

    filter.catch(exception, host);

    expect(reply).toHaveBeenCalledWith(
      response,
      {
        success: false,
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed.",
          details: ["email: must be an email address"],
        },
        requestId: "day5-test-001",
      },
      HttpStatus.BAD_REQUEST,
    );
  });

  it("does not expose unexpected server exception details", () => {
    const exception = new Error(
      "Sensitive internal connection details",
    );

    filter.catch(exception, host);

    expect(reply).toHaveBeenCalledWith(
      response,
      expect.objectContaining({
        success: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "An unexpected server error occurred.",
        },
        requestId: "day5-test-001",
      }),
      HttpStatus.INTERNAL_SERVER_ERROR,
    );

    const [, payload] = reply.mock.calls[0];

    expect(JSON.stringify(payload)).not.toContain(
      "Sensitive internal connection details",
    );
  });

  it("maps a known HTTP exception to its status", () => {
    const exception = new HttpException(
      "Resource conflict",
      HttpStatus.CONFLICT,
    );

    filter.catch(exception, host);

    expect(reply).toHaveBeenCalledWith(
      response,
      expect.objectContaining({
        success: false,
        error: expect.objectContaining({
          code: "CONFLICT",
          message: "Resource conflict",
        }),
      }),
      HttpStatus.CONFLICT,
    );
  });
});