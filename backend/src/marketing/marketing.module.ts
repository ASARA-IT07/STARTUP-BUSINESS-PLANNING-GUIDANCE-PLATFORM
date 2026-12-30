import { Module } from "@nestjs/common";
import { PlansController } from "./plans/plans.controller.js";
import { PlansService } from "./plans/plans.service.js";
import { ProvidersController } from "./providers/providers.controller.js";
import { ProvidersService } from "./providers/providers.service.js";
import { ProviderCacheService } from "./providers/provider-cache.service.js";

@Module({ controllers: [PlansController, ProvidersController], providers: [PlansService, ProvidersService, ProviderCacheService] })
export class MarketingModule {}
