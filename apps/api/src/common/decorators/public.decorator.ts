import { SetMetadata } from "@nestjs/common";

export const IS_PUBLIC_KEY = "api:is-public";

export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);