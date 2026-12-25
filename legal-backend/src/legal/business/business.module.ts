import { Module } from "@nestjs/common";
import { BusinessContext } from "./business-context.js";
import { BusinessController } from "./business.controller.js";
import { MockBusinessContext } from "./mock-business-context.js";

@Module({
  controllers: [BusinessController],
  providers: [{ provide: BusinessContext, useClass: MockBusinessContext }],
  exports: [BusinessContext],
})
export class BusinessModule {}
