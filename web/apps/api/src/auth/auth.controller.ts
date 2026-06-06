import { Controller, Get, Post } from "@nestjs/common";

@Controller("auth")
export class AuthController {
  @Post("register")
  register() {
    return { todo: "create user" };
  }

  @Post("login")
  login() {
    return { todo: "issue session" };
  }

  @Post("logout")
  logout() {
    return { todo: "clear session" };
  }

  @Get("me")
  me() {
    return { todo: "return current user" };
  }
}
