import { Body, Controller, Get, Param, Post, Sse } from "@nestjs/common";
import { Observable, interval, map } from "rxjs";
import type { JobEvent, Thread } from "@soundthread/shared";

@Controller("jobs")
export class JobsController {
  @Post()
  submit(@Body() _body: { thread: Thread; projectId?: string }) {
    // TODO: validate (spec §6.4) + quota check + enqueue -> return { jobId }
    return { todo: "enqueue job", jobId: "stub" };
  }

  @Get(":id")
  status(@Param("id") id: string) {
    return { todo: `job status ${id}` };
  }

  @Post(":id/cancel")
  cancel(@Param("id") id: string) {
    return { todo: `cancel job ${id}` };
  }

  @Get(":id/output")
  output(@Param("id") id: string) {
    return { todo: `signed url for job ${id} output` };
  }

  /** Live progress + console stream. Placeholder heartbeat. */
  @Sse(":id/events")
  events(@Param("id") _id: string): Observable<{ data: JobEvent }> {
    return interval(1000).pipe(
      map((n): { data: JobEvent } => ({
        data: { type: "progress", value: Math.min(100, n * 10) },
      })),
    );
  }
}
