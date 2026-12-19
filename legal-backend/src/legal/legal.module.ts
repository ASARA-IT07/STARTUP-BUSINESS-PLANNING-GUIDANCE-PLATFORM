import { Module } from "@nestjs/common";
import { AuthModule } from "./auth/auth.module.js";
import { BusinessModule } from "./business/business.module.js";

// The one module the team's application would import. Legal's own modules
// (sources, requirements, evidence, ...) are added here.
@Module({ imports: [AuthModule, BusinessModule] })
export class LegalModule {}
