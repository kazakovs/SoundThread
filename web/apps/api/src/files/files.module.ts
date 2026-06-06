import { Module } from "@nestjs/common";
import { FilesController } from "./files.controller.js";

/**
 * Input audio uploads + output downloads via object store (spec §7.2, §9).
 * Stub — validate type/size, store, and read WAV properties on upload.
 */
@Module({
  controllers: [FilesController],
})
export class FilesModule {}
