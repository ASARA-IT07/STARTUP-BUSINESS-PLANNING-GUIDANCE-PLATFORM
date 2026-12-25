import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { BusinessOwnerGuard } from "../business/business-owner.guard.js";
import { BusinessModule } from "../business/business.module.js";
import { AuthGuard } from "./auth.guard.js";
import { AuthProvider } from "./auth.provider.js";
import { DevAuthProvider } from "./dev-auth.provider.js";
import { MeController } from "./me.controller.js";
import { RolesGuard } from "./roles.guard.js";

// The three checks apply to every endpoint, so a new one cannot forget them.
// They run in the order listed.
@Module({
  imports: [BusinessModule],
  controllers: [MeController],
  providers: [
    { provide: AuthProvider, useClass: DevAuthProvider },
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: BusinessOwnerGuard },
  ],
})
export class AuthModule {}
