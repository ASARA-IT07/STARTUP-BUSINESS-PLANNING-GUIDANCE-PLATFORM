import { Controller, Get } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Roles } from "../auth/decorators.js";
import { AuditService } from "./audit.service.js";

// There is deliberately no way to change or delete an entry.
@ApiTags("review")
@Roles("REVIEWER")
@Controller("review/audit")
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @ApiOperation({ summary: "The newest 500 audit entries" })
  list() {
    return this.audit.list();
  }
}
