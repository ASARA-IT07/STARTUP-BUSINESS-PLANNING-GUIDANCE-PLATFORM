import { Module } from "@nestjs/common";
import { APP_GUARD } from "@nestjs/core";
import { UsersModule } from "../../users/users.module.js";
import { BusinessOwnerGuard } from "../business/business-owner.guard.js";
import { BusinessModule } from "../business/business.module.js";
import { AuthGuard } from "./auth.guard.js";
import { AuthProvider } from "./auth.provider.js";
import { LegalSignIn } from "./legal-sign-in.js";
import { MeController } from "./me.controller.js";
import { PlatformAuthProvider } from "./platform-auth.provider.js";
import { RolesGuard } from "./roles.guard.js";

// The three checks apply to every endpoint, so a new one cannot forget them.
// They run in the order listed.
@Module({
  imports: [BusinessModule, UsersModule],
  controllers: [MeController],
  providers: [
    { provide: AuthProvider, useClass: PlatformAuthProvider },
    LegalSignIn,
    { provide: APP_GUARD, useClass: AuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: BusinessOwnerGuard },
  ],
})
export class AuthModule {}
