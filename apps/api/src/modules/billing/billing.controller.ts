import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Inject,
  Param,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { createHmac, timingSafeEqual } from "node:crypto";
import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AdminRolesGuard } from "../admin/admin.guard.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { BillingService } from "./billing.service.js";

@Controller("billing")
export class BillingController {
  constructor(
    @Inject(BillingService) private readonly billingService: BillingService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("User session required.");
    }
    return req.user.id;
  }

  @Get("state")
  @UseGuards(AuthenticationGuard, AuthOriginGuard)
  async getState(@Req() req: AuthenticatedRequest) {
    return this.billingService.getBillingState(this.getUserId(req));
  }

  @Post("subscribe")
  @UseGuards(AuthenticationGuard, AuthOriginGuard)
  async subscribe(
    @Req() req: AuthenticatedRequest,
    @Body() body: { planKey: string; idempotencyKey?: string; orgId?: string },
  ) {
    const requestedPlan = body?.planKey?.trim().toUpperCase();
    if (requestedPlan && requestedPlan !== "FREE") {
      throw new BadRequestException(
        "Paid plan upgrades require a verified payment checkout and webhook confirmation.",
      );
    }
    return this.billingService.subscribeToPlan(this.getUserId(req), {
      ...body,
      planKey: "FREE",
    });
  }

  @Post("feature-flags")
  @UseGuards(AuthenticationGuard, AuthOriginGuard, AdminRolesGuard)
  async updateFlags(
    @Req() req: AuthenticatedRequest,
    @Body() body: { targetUserId?: string; flags: Record<string, boolean> },
  ) {
    return this.billingService.updateFeatureFlags(
      body?.targetUserId?.trim() || this.getUserId(req),
      body?.flags ?? {},
    );
  }

  @Post("invoices/:id/refund")
  @UseGuards(AuthenticationGuard, AuthOriginGuard, AdminRolesGuard)
  async refund(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { targetUserId?: string; reason?: string },
  ) {
    return this.billingService.refundInvoice(
      id,
      body?.targetUserId?.trim() || this.getUserId(req),
      body?.reason,
    );
  }

  @Post("webhook")
  @Public()
  async webhook(
    @Headers("x-billing-signature") signature: string | undefined,
    @Body()
    body: {
      eventId: string;
      eventType: string;
      userId: string;
      planKey?: string;
    },
  ) {
    const secret = process.env.BILLING_WEBHOOK_SECRET;
    if (!secret || !signature) {
      throw new UnauthorizedException("Missing or unconfigured webhook signature.");
    }

    const expected = createHmac("sha256", secret)
      .update(JSON.stringify(body ?? {}))
      .digest("hex");
    const providedBuf = Buffer.from(signature.trim(), "utf8");
    const expectedBuf = Buffer.from(expected, "utf8");

    if (
      providedBuf.length !== expectedBuf.length ||
      !timingSafeEqual(providedBuf, expectedBuf)
    ) {
      throw new UnauthorizedException("Invalid webhook signature.");
    }

    return this.billingService.handleWebhook(body);
  }
}
