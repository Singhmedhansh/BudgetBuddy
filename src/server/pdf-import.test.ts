import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { positionHdfcRows, readHdfcStatement } from "@/domain/hdfc-statement";
import { pdfText } from "./pdf-text";

it("unlocks the synthetic HDFC PDF and reads both pages without AI", async () => {
  const bytes = new Uint8Array(readFileSync(new URL("../test/fixtures/hdfc-synthetic-encrypted.pdf", import.meta.url)));
  expect(await pdfText(bytes)).toEqual({ ok: false, reason: "encrypted" });
  expect(await pdfText(bytes, "incorrect")).toEqual({ ok: false, reason: "wrong_password" });
  const pdf = await pdfText(bytes, "fixture-only", true);
  if (!pdf.ok) throw new Error(pdf.reason);
  expect(pdf.pages).toBe(2);
  const statement = readHdfcStatement("HDFC Bank\n" + positionHdfcRows(pdf.positioned ?? []), "INR");
  expect(statement?.rows.map(({ description, amount }) => [description, amount])).toEqual([
    ["Fixture UPI Groceries", -12050],
    ["Fixture Salary", 50000],
  ]);
  expect(statement?.closing).toBe(137950);
});
