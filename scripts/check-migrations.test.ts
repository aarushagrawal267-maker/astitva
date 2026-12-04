import { describe, expect, it } from "vitest";
import { analyseSql } from "./check-migrations.mjs";

describe("analyseSql", () => {
  it("accepts expand-only migrations", () => {
    const sql = `
      -- CreateTable
      CREATE TABLE "Piece" ("id" TEXT NOT NULL, CONSTRAINT "Piece_pkey" PRIMARY KEY ("id"));
      ALTER TABLE "User" ADD COLUMN "nickname" TEXT;
      ALTER TABLE "User" ADD COLUMN "tier" INTEGER NOT NULL DEFAULT 0;
      ALTER TABLE "AuditLog" ADD COLUMN "note" TEXT;
    `;
    const r = analyseSql(sql);
    expect(r.destructive).toEqual([]);
    expect(r.appendOnly).toEqual([]);
  });

  it("flags destructive statements", () => {
    const r = analyseSql(`
      ALTER TABLE "User" DROP COLUMN "legacy";
      ALTER TABLE "User" ALTER COLUMN "name" SET NOT NULL;
      ALTER TABLE "User" ALTER COLUMN "age" SET DATA TYPE SMALLINT;
      ALTER TABLE "User" ADD COLUMN "required" TEXT NOT NULL;
      ALTER TABLE "User" RENAME COLUMN "a" TO "b";
    `);
    expect(r.destructive).toHaveLength(5);
  });

  it("ignores commented-out statements", () => {
    expect(analyseSql(`-- DROP TABLE "User";\n/* TRUNCATE "x"; */`).destructive).toEqual([]);
  });

  it("protects append-only tables beyond adding columns", () => {
    const r = analyseSql(
      `ALTER TABLE "AuditLog" DROP COLUMN "before"; UPDATE "ProvenanceEvent" SET "x" = 1;`,
    );
    expect(r.appendOnly).toHaveLength(2);
    expect(analyseSql(`ALTER TABLE "AuditLog" ADD COLUMN "x" TEXT NOT NULL;`).appendOnly).toHaveLength(1);
  });

  it("warns about non-concurrent indexes", () => {
    expect(analyseSql(`CREATE INDEX "a_idx" ON "Piece"("slug");`).warnings).toHaveLength(1);
    expect(analyseSql(`CREATE INDEX CONCURRENTLY "a_idx" ON "Piece"("slug");`).warnings).toHaveLength(0);
  });

  it("exempts append-only tables created in the same migration", () => {
    const sql = `
      CREATE TABLE "ShipmentEvent" ("id" TEXT NOT NULL, "shipmentId" TEXT NOT NULL);
      ALTER TABLE "ShipmentEvent" ADD CONSTRAINT "ShipmentEvent_shipmentId_fkey" FOREIGN KEY ("shipmentId") REFERENCES "Shipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
    `;
    expect(analyseSql(sql).appendOnly).toEqual([]);
    expect(analyseSql(`ALTER TABLE "ConsentRecord" DROP COLUMN "source";`).appendOnly).toHaveLength(1);
    expect(analyseSql(`DELETE FROM "VerificationLookup";`).appendOnly).toHaveLength(1);
  });
});
