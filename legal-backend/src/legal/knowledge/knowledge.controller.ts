import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { z } from "zod";
import { IdPipe, ZodPipe } from "../common/input.js";
import { KnowledgeService } from "./knowledge.service.js";

// Published content only, for any signed-in user.
@ApiTags("knowledge")
@Controller("knowledge")
export class KnowledgeController {
  constructor(private readonly knowledge: KnowledgeService) {}

  @Get("sources")
  @ApiOperation({ summary: "The current version of each published source" })
  list() {
    return this.knowledge.list();
  }

  @Get("sources/:sourceId")
  @ApiQuery({ name: "versionId", required: false })
  @ApiOperation({ summary: "A published source, or an older version of it" })
  get(
    @Param("sourceId", IdPipe) sourceId: string,
    @Query("versionId") versionId?: string,
  ) {
    return this.knowledge.get(sourceId, versionId);
  }

  @Get("sources/:sourceId/provisions/:provisionId")
  @ApiOperation({ summary: "One published section" })
  provision(
    @Param("sourceId", IdPipe) sourceId: string,
    @Param("provisionId", IdPipe) provisionId: string,
  ) {
    return this.knowledge.getProvision(sourceId, provisionId);
  }

  @Get("search")
  @ApiOperation({ summary: "Search current published content" })
  search(@Query("q", new ZodPipe(z.string().max(200))) q: string) {
    return this.knowledge.search(q);
  }
}
