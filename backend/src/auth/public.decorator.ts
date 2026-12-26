import { applyDecorators, SetMetadata } from "@nestjs/common";
import { Public as SkipSignIn } from "@nestjs/authentication";

export const IS_PUBLIC = "public";

// No sign-in needed. Two checks run on every route (the platform's sign-in and
// Legal's AuthGuard), and this label opens both. Use this one, not the one in
// @nestjs/authentication. Everything without it needs a sign-in.
export const Public = () =>
  applyDecorators(SkipSignIn(), SetMetadata(IS_PUBLIC, true));
