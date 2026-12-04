// Tests run against the dedicated test database, never the development one.
import "dotenv/config";
if (process.env["DATABASE_URL_TEST"]) process.env["DATABASE_URL"] = process.env["DATABASE_URL_TEST"];
process.env["APP_ENV"] = "test";
