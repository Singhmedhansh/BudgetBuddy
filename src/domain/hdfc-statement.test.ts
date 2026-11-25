import { expect, it } from "vitest";
import { positionHdfcRows, readHdfcStatement, type StatementCell } from "./hdfc-statement";

const row = (y: number, values: string[]): StatementCell[] =>
  values.flatMap((text, i) => text ? [{ text, x: 20 + 80 * i, y }] : []);
const header = row(700, ["Date", "Narration", "Value Date", "Withdrawal Amt", "Deposit Amt", "Closing Balance"]);

it("keeps empty amount cells and wrapped narration across repeated page headers", () => {
  const pages = [
    [...header, ...row(680, ["05/11/26", "UPI", "06/11/26", "120.50", "", "879.50"]), ...row(670, ["", "Groceries"])],
    [...header, ...row(680, ["06/11/26", "Salary", "07/11/26", "", "500.00", "1379.50"])],
  ];
  const read = readHdfcStatement("HDFC Bank\n" + positionHdfcRows(pages), "INR");
  expect(read?.rows.map(({ date, amount, description }) => ({ date, amount, description }))).toEqual([
    { date: "2026-11-05", amount: -12050, description: "UPI Groceries" },
    { date: "2026-11-06", amount: 50000, description: "Salary" },
  ]);
  expect(read?.closing).toBe(137950);
  pages[1][pages[1].length - 1].text = "1397.50";
  expect(readHdfcStatement("HDFC Bank\n" + positionHdfcRows(pages), "INR")).toBeNull();
});
