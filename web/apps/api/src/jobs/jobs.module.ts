import { Module } from "@nestjs/common";
import { JobsController } from "./jobs.controller.js";

/**
 * Job submission + lifecycle + live event stream (spec §7.4, §7.5).
 * Stub — validate thread, enforce DAILY_JOB_QUOTA, enqueue (BullMQ/Redis),
 * stream JobEvents over WS/SSE, expose output download.
 */
@Module({
  controllers: [JobsController],
})
export class JobsModule {}
