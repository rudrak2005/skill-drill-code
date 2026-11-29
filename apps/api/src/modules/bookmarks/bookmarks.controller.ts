import {
  Body,
  Controller,
  Delete,
  Get,
  Inject,
  Param,
  Patch,
  Post,
  Req,
  UnauthorizedException,
  UseGuards,
} from "@nestjs/common";
import { AuthenticationGuard } from "../../common/guards/authentication.guard.js";
import type { AuthenticatedRequest } from "../../common/types/authenticated-request.js";
import { AuthOriginGuard } from "../auth/auth-origin.guard.js";
import { BookmarksService } from "./bookmarks.service.js";

@Controller("bookmarks")
@UseGuards(AuthOriginGuard, AuthenticationGuard)
export class BookmarksController {
  constructor(
    @Inject(BookmarksService)
    private readonly bookmarksService: BookmarksService,
  ) {}

  private getUserId(req: AuthenticatedRequest): string {
    if (!req.user?.id) {
      throw new UnauthorizedException("Authentication required.");
    }
    return req.user.id;
  }

  @Get()
  getDashboard(@Req() req: AuthenticatedRequest) {
    return this.bookmarksService.getDashboard(this.getUserId(req));
  }

  @Post()
  addBookmark(
    @Req() req: AuthenticatedRequest,
    @Body() body: { problemId?: string; problemSlug?: string },
  ) {
    const ref = body.problemId || body.problemSlug || "";
    return this.bookmarksService.addBookmark(this.getUserId(req), ref);
  }

  @Delete(":problemRef")
  removeBookmark(
    @Req() req: AuthenticatedRequest,
    @Param("problemRef") problemRef: string,
  ) {
    return this.bookmarksService.removeBookmark(
      this.getUserId(req),
      problemRef,
    );
  }

  @Patch(":id")
  updateBookmark(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { note?: string; revisionStatus?: string },
  ) {
    return this.bookmarksService.updateBookmark(
      this.getUserId(req),
      id,
      body ?? {},
    );
  }

  @Post("collections")
  createCollection(
    @Req() req: AuthenticatedRequest,
    @Body() body: { name?: string; description?: string; isPublic?: boolean },
  ) {
    return this.bookmarksService.createCollection(
      this.getUserId(req),
      body ?? {},
    );
  }

  @Patch("collections/:id")
  updateCollection(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
    @Body() body: { name?: string; description?: string; isPublic?: boolean },
  ) {
    return this.bookmarksService.updateCollection(
      this.getUserId(req),
      id,
      body ?? {},
    );
  }

  @Delete("collections/:id")
  deleteCollection(
    @Req() req: AuthenticatedRequest,
    @Param("id") id: string,
  ) {
    return this.bookmarksService.deleteCollection(this.getUserId(req), id);
  }

  @Post("collections/:id/items")
  addToCollection(
    @Req() req: AuthenticatedRequest,
    @Param("id") collectionId: string,
    @Body() body: { bookmarkId: string },
  ) {
    return this.bookmarksService.addToCollection(
      this.getUserId(req),
      collectionId,
      body.bookmarkId,
    );
  }

  @Delete("collections/:id/items/:bookmarkId")
  removeFromCollection(
    @Req() req: AuthenticatedRequest,
    @Param("id") collectionId: string,
    @Param("bookmarkId") bookmarkId: string,
  ) {
    return this.bookmarksService.removeFromCollection(
      this.getUserId(req),
      collectionId,
      bookmarkId,
    );
  }
}
