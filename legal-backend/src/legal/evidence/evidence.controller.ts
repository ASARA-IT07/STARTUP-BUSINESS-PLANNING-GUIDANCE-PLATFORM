import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { CurrentUser } from "../auth/current-user.js";
import { Roles, User } from "../auth/decorators.js";
import { IdPipe, ZodBody, ZodPipe } from "../common/input.js";
import { MAX_BYTES, type UploadedFileData } from "../files/file-check.js";
import { detailsSchema, type EvidenceDetails } from "./evidence.schemas.js";
import { EvidenceService } from "./evidence.service.js";

// One file, held in memory until it has been checked.
const upload = FileInterceptor("file", {
  limits: { fileSize: MAX_BYTES, files: 1, fields: 4 },
  // Otherwise names with non-English letters arrive garbled.
  defParamCharset: "utf8",
} as Parameters<typeof FileInterceptor>[1]);

const text = { type: "string" };
const binary = { type: "string", format: "binary" };

// In a form upload the details travel as one JSON text field.
function readDetails(json: string | undefined): EvidenceDetails {
  let value: unknown;
  try {
    value = JSON.parse(json ?? "");
  } catch {
    throw new BadRequestException("details must be JSON.");
  }
  return new ZodPipe(detailsSchema).transform(value);
}

@ApiTags("evidence")
@Roles("OWNER")
@Controller("businesses/:businessId/evidence")
export class EvidenceController {
  constructor(private readonly evidence: EvidenceService) {}

  @Get()
  @ApiOperation({ summary: "This business's evidence, drafts included" })
  list(@Param("businessId") businessId: string) {
    return this.evidence.list(businessId);
  }

  @Get(":evidenceId")
  get(
    @Param("businessId") businessId: string,
    @Param("evidenceId", IdPipe) evidenceId: string,
  ) {
    return this.evidence.get(businessId, evidenceId);
  }

  @Post()
  @UseInterceptors(upload)
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      properties: { requirementId: text, details: text, file: binary },
    },
  })
  @ApiOperation({ summary: "Save a draft. Never completes a requirement." })
  create(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Body("requirementId", IdPipe) requirementId: string,
    @Body("details") details: string,
    @UploadedFile() file?: UploadedFileData,
  ) {
    return this.evidence.create(
      user,
      businessId,
      requirementId,
      readDetails(details),
      file,
    );
  }

  @Patch(":evidenceId")
  @ZodBody(detailsSchema)
  update(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("evidenceId", IdPipe) evidenceId: string,
    @Body(new ZodPipe(detailsSchema)) details: EvidenceDetails,
  ) {
    return this.evidence.update(user, businessId, evidenceId, details);
  }

  @Delete(":evidenceId")
  @HttpCode(204)
  remove(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("evidenceId", IdPipe) evidenceId: string,
  ) {
    return this.evidence.remove(user, businessId, evidenceId);
  }

  @Post(":evidenceId/versions")
  @HttpCode(200)
  @UseInterceptors(upload)
  @ApiConsumes("multipart/form-data")
  @ApiBody({ schema: { type: "object", properties: { file: binary } } })
  replaceFile(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("evidenceId", IdPipe) evidenceId: string,
    @UploadedFile() file?: UploadedFileData,
  ) {
    return this.evidence.replaceFile(user, businessId, evidenceId, file);
  }

  @Post(":evidenceId/submit")
  @HttpCode(200)
  submit(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("evidenceId", IdPipe) evidenceId: string,
  ) {
    return this.evidence.submit(user, businessId, evidenceId);
  }

  @Post(":evidenceId/withdraw")
  @HttpCode(200)
  withdraw(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("evidenceId", IdPipe) evidenceId: string,
  ) {
    return this.evidence.withdraw(user, businessId, evidenceId);
  }

  @Get(":evidenceId/versions/:versionId/file")
  @ApiOperation({ summary: "A download link that lasts 5 minutes" })
  file(
    @User() user: CurrentUser,
    @Param("businessId") businessId: string,
    @Param("evidenceId", IdPipe) evidenceId: string,
    @Param("versionId", IdPipe) versionId: string,
  ) {
    return this.evidence.fileLink(user, businessId, evidenceId, versionId);
  }
}
