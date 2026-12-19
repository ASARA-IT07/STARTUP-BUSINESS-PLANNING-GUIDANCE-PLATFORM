import { Controller, Get, HttpStatus, Res } from "@nestjs/common";
import { ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { Public } from "../legal/auth/decorators.js";
import { HealthService, type Health } from "./health.service.js";

@ApiTags("health")
@Public()
@Controller("health")
export class HealthController {
  constructor(private readonly health: HealthService) {}

  @Get()
  @ApiOperation({ summary: "Whether the database and Redis answer" })
  @ApiResponse({ status: 200, description: "Both are up" })
  @ApiResponse({ status: 503, description: "At least one is down" })
  async get(@Res({ passthrough: true }) response: Response): Promise<Health> {
    const result = await this.health.check();
    if (result.status !== "ok") response.status(HttpStatus.SERVICE_UNAVAILABLE);
    return result;
  }
}
