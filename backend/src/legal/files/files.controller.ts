import {
  Controller,
  ForbiddenException,
  Get,
  NotFoundException,
  Param,
  Query,
  Res,
  StreamableFile,
} from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import type { Response } from "express";
import { PrismaService } from "../../database/prisma.service.js";
import { Public } from "../auth/decorators.js";
import { IdPipe } from "../common/input.js";
import { FileLinks } from "./file-links.js";
import { FileStorage } from "./file-storage.js";

@ApiTags("files")
@Controller("files")
export class FilesController {
  constructor(
    private readonly db: PrismaService,
    private readonly storage: FileStorage,
    private readonly links: FileLinks,
  ) {}

  // Public because the signed link is the permission.
  @Public()
  @Get(":fileId")
  @ApiOperation({ summary: "Download with a signed link" })
  async download(
    @Param("fileId", IdPipe) fileId: string,
    @Query("expires") expires: string,
    @Query("signature") signature: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    if (!this.links.isValid(fileId, String(expires), String(signature)))
      throw new ForbiddenException("This link has expired or is not valid.");
    const file = await this.db.storedFile.findUnique({
      where: { id: fileId },
    });
    const data = file && (await this.storage.read(file.storageKey));
    if (!file || !data) throw new NotFoundException();
    response.set({
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    // Always a download, never shown inside our own pages.
    return new StreamableFile(data, {
      type: file.mimeType,
      disposition: `attachment; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
      length: data.length,
    });
  }
}
