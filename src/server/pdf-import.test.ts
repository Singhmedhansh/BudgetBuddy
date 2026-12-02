import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { positionHdfcRows, readHdfcStatement } from "@/domain/hdfc-statement";
import { readIndianBankStatement } from "@/domain/indian-bank-statement";
import { fingerprints } from "@/domain/statement";
import { tinyPdf } from "@/test/tiny-pdf";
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

it.each([
  ["State Bank of India", "Date Particulars Debit Credit Balance", "03/11/26 UPI Groceries 120.50 - 879.50", "04/11/26 Salary - 500.00 1379.50"],
  ["ICICI Bank", "Date Narration Amount Balance", "03-Nov-2026 UPI Groceries 120.50 DR 879.50 CR", "04-Nov-2026 Salary 500.00 CR 1379.50 CR"],
  ["Axis Bank", "Date Description Amount Balance", "03-11-2026 UPI Groceries 120.50 DR 879.50", "04-11-2026 Salary 500.00 CR 1379.50"],
])("checks dates, signs, running balance and import identity for a synthetic %s layout", async (bank, header, first, second) => {
  const lines = [bank, "Opening balance 1000.00", header, first, second, "Closing balance 1379.50"];
  const pdf = await pdfText(tinyPdf(lines));
  if (!pdf.ok) throw new Error(pdf.reason);
  const result = readIndianBankStatement(pdf.text, "INR");
  expect(result?.rows.map(({ date, amount }) => [date, amount])).toEqual([["2026-11-03", -12050], ["2026-11-04", 50000]]);
  expect(result?.closing).toBe(137950);
  const rows = result!.rows;
  expect(fingerprints("a", rows)).toEqual(fingerprints("a", readIndianBankStatement(pdf.text, "INR")!.rows));
  expect(new Set(fingerprints("a", [rows[0], rows[0]])).size).toBe(2);
  expect(readIndianBankStatement(lines.join("\n").replace("879.50", "880.50"), "INR")).toBeNull();
  expect(readIndianBankStatement(lines.join("\n").replace("Closing balance 1379.50", "Closing balance 1378.50"), "INR")).toBeNull();
  expect(readIndianBankStatement(lines.join("\n").replace(first, "03/11/26 ambiguous row"), "INR")).toBeNull();
});
