import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Inject,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import {
  AiAssistantService,
  type AssistantChatRequest,
} from "./ai-assistant.service.js";
import { AiUserThrottlerGuard } from "./ai-user-throttler.guard.js";

@Controller("ai/assistant")
@UseGuards(AuthenticationGuard, AuthOriginGuard, AiUserThrottlerGuard)
export class AiAssistantController {
  constructor(
    @Inject(AiAssistantService)
    private readonly assistantService: AiAssistantService,
  ) {}

  @Post("chat")
  @HttpCode(HttpStatus.OK)
  chat(
    @Req() request: AuthenticatedRequest,
    @Body() body: AssistantChatRequest,
  ) {
    if (!request.user?.id) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.assistantService.chat(body ?? { message: "" });
  }
}
