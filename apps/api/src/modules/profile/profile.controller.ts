import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { Throttle } from "@nestjs/throttler";
import { Equals, IsString, MaxLength, MinLength } from "class-validator";
import type { Response } from "express";
import { Public } from "../../common/decorators/public.decorator.js";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { clearSessionCookie } from "../auth/session-cookie.js";
import { ProfileService, type UpdateProfileDto } from "./profile.service.js";

class DeleteAccountDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password!: string;

  @IsString()
  @Equals("DELETE", { message: 'Confirmation must be exactly "DELETE".' })
  confirmation!: string;
}

@Controller("profile")
export class ProfileController {
  constructor(
    @Inject(ProfileService)
    private readonly profileService: ProfileService,
  ) {}

  @Get("me")
  @UseGuards(AuthOriginGuard, AuthenticationGuard)
  getMyProfile(@Req() req: AuthenticatedRequest) {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.profileService.getMyProfile(userId);
  }

  @Patch("me")
  @UseGuards(AuthOriginGuard, AuthenticationGuard)
  updateMyProfile(
    @Req() req: AuthenticatedRequest,
    @Body() body: UpdateProfileDto,
  ) {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.profileService.updateMyProfile(userId, body ?? {});
  }

  @Delete("me")
  @HttpCode(HttpStatus.OK)
  @UseGuards(AuthOriginGuard, AuthenticationGuard)
  @Throttle({ default: { limit: 3, ttl: 15 * 60 * 1000 } })
  async deleteMyAccount(
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
    @Body() dto: DeleteAccountDto,
  ) {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    const result = await this.profileService.deleteMyAccount(
      userId,
      dto.password,
    );
    clearSessionCookie(response);
    return result;
  }

  @Get(":username")
  @Public()
  getPublicProfile(
    @Param("username") username: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.profileService.getPublicProfile(username, req.user?.id);
  }

  @Post(":username/follow")
  @UseGuards(AuthOriginGuard, AuthenticationGuard)
  toggleFollow(
    @Param("username") username: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = req.user?.id;
    if (!userId) {
      throw new UnauthorizedException("Authentication required.");
    }
    return this.profileService.toggleFollow(userId, username);
  }
}
