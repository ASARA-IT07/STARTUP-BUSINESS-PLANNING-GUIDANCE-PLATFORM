import { Controller, Get, Param, Query } from "@nestjs/common";
import { User } from "../../legal/auth/decorators.js";
import type { CurrentUser } from "../../legal/auth/current-user.js";
import { ZodPipe } from "../../legal/common/input.js";
import { ProviderFilterSchema, type ProviderFilterDto } from "./providers.schemas.js";
import { ProvidersService } from "./providers.service.js";

@Controller(["marketing/providers", "providers"])
export class ProvidersController {
  constructor(private readonly providers: ProvidersService) {}
  @Get() list(@User() _user: CurrentUser, @Query(new ZodPipe(ProviderFilterSchema)) filter: ProviderFilterDto) { return this.providers.findAll(filter); }
  @Get(":id") one(@User() _user: CurrentUser, @Param("id") id: string) { return this.providers.findOne(id); }
}
