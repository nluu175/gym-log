import { config } from "dotenv";
import { defineConfig } from "prisma/config";

// Same env files as Next.js, so one .env.local serves both.
config({ path: [".env.local", ".env"], quiet: true });

// The CLI (migrate, studio, seed) prefers Neon's direct connection; the app uses the pooled DATABASE_URL.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL || "",
  },
});
