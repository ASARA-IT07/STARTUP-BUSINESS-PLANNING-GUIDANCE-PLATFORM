import { Module } from "@nestjs/common";
import { BusinessContext } from "./business-context.js";
import { BusinessController } from "./business.controller.js";
import { PlatformBusinessContext } from "./platform-business-context.js";

@Module({
  controllers: [BusinessController],
  providers: [{ provide: BusinessContext, useClass: PlatformBusinessContext }],
  exports: [BusinessContext],
})
export class BusinessModule {}
