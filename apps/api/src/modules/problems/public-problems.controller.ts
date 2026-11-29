
import {
  Controller,
  Get,
  Inject,
  Param,
  Query,
} from "@nestjs/common";

import { Public } from "../../common/decorators/public.decorator.js";
import {
  PublicProblemsService,
  type PublicProblemQuery,
} from "./public-problems.service.js";

@Public()
@Controller("problems")
export class PublicProblemsController {
  constructor(
    @Inject(PublicProblemsService)
    private readonly publicProblemsService: PublicProblemsService,
  ) {}

  @Get()
  list(@Query() query: PublicProblemQuery) {
    return this.publicProblemsService.list(query);
  }

  @Get(":slug")
  getBySlug(@Param("slug") slug: string) {
    return this.publicProblemsService.getBySlug(slug);
  }
}
