import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
} from "@nestjs/common";
import type { Thread } from "@soundthread/shared";

@Controller("projects")
export class ProjectsController {
  @Get()
  list() {
    return { todo: "list current user's projects" };
  }

  @Post()
  create(@Body() _body: { name: string; thread: Thread }) {
    return { todo: "create project" };
  }

  @Get(":id")
  get(@Param("id") id: string) {
    return { todo: `get project ${id}` };
  }

  @Put(":id")
  update(@Param("id") id: string, @Body() _body: { name?: string; thread?: Thread }) {
    return { todo: `update project ${id}` };
  }

  @Delete(":id")
  remove(@Param("id") id: string) {
    return { todo: `delete project ${id}` };
  }
}
