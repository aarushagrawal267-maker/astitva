import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  // Omitted when unset (exactOptionalPropertyTypes): `prisma generate` needs no database.
  datasource: process.env["DATABASE_URL"] ? { url: process.env["DATABASE_URL"] } : {},
});
