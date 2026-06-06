import { Module } from "@nestjs/common";
import { AuthController } from "./auth.controller.js";

/**
 * Auth: email+password sessions (see spec §9). Stub — wire up password hashing,
 * session/JWT issuance, and rate limiting.
 */
@Module({
  controllers: [AuthController],
})
export class AuthModule {}
