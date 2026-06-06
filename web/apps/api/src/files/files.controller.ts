import { Controller, Get, Param, Post } from "@nestjs/common";

@Controller("files")
export class FilesController {
  @Post()
  upload() {
    // TODO: multipart upload -> validate -> store -> return { fileKey, name, properties }
    return { todo: "upload input audio" };
  }

  @Get(":key")
  download(@Param("key") key: string) {
    return { todo: `signed url for ${key}` };
  }
}
