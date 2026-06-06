/**
 * @soundthread/shared
 *
 * Single source of truth for the data contracts shared between the frontend
 * (editor), the API (NestJS) and the engine/worker. Mirrors §5 of
 * docs/web-rewrite-spec.md.
 */
export * from "./registry.js";
export * from "./thread.js";
export * from "./job.js";
export * from "./user.js";
