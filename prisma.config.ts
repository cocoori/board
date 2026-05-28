import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node --env-file=.env --import tsx/esm prisma/seed.ts",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
});
