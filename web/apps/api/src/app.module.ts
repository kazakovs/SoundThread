import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { AuthModule } from "./auth/auth.module.js";
import { ProjectsModule } from "./projects/projects.module.js";
import { FilesModule } from "./files/files.module.js";
import { JobsModule } from "./jobs/jobs.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    AuthModule,
    ProjectsModule,
    FilesModule,
    JobsModule,
  ],
})
export class AppModule {}
