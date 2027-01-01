import { Module } from "@nestjs/common";
import { CategoriesController } from "./categories.controller.js";
import { CategoriesService } from "./categories.service.js";
import { ItemsController } from "./items.controller.js";
import { ItemsService } from "./items.service.js";

// Products & Services: the catalogue of the signed-in user's business.
@Module({
  controllers: [CategoriesController, ItemsController],
  providers: [CategoriesService, ItemsService],
})
export class ProdServsModule {}
