import { Module } from "@nestjs/common";
import { ENV } from "../../config/config.module.js";
import type { Env } from "../../config/env.js";
import { FileLinks } from "./file-links.js";
import { FileStorage, LocalStorage } from "./file-storage.js";
import { FilesController } from "./files.controller.js";

@Module({
  controllers: [FilesController],
  providers: [
    {
      provide: FileStorage,
      useFactory: (env: Env) => new LocalStorage(env.FILE_STORAGE_DIR),
      inject: [ENV],
    },
    FileLinks,
  ],
  exports: [FileStorage, FileLinks],
})
export class FilesModule {}
