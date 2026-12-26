import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { CurrentUser } from "./current-user.js";
import { User } from "./decorators.js";

@ApiTags("sign-in")
@Controller("me")
export class MeController {
  @Get()
  @ApiOperation({ summary: "The signed-in user and their roles" })
  get(@User() user: CurrentUser): CurrentUser {
    return user;
  }
}
