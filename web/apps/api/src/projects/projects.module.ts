import { Module } from "@nestjs/common";
import { ProjectsController } from "./projects.controller.js";

/** Saved threads (CRUD). Persist Project.thread as JSONB in Postgres (spec §9). */
@Module({
  controllers: [ProjectsController],
})
export class ProjectsModule {}
