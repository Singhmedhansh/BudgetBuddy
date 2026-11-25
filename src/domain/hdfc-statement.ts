import { parseStatementAmount, parseStatementDate, type ParsedRow } from "./statement";

export type StatementCell = { text: string; x: number; y: number };

/** Preserve empty debit and credit cells when rebuilding the table from PDF text positions. */
export function positionHdfcRows(pages: StatementCell[][]): string {
  const output: string[] = [];
  for (const page of pages) {
    const lines: StatementCell[][] = [];
    for (const cell of [...page].sort((a, b) => b.y - a.y || a.x - b.x)) {
      const last = lines.at(-1);
      if (last && Math.abs(last[0].y - cell.y) <= 2) last.push(cell);
      else lines.push([cell]);
    }
    let columns: StatementCell[] = [];
    let previous: string[] | undefined;
    for (const line of lines) {
      line.sort((a, b) => a.x - b.x);
      const text = line.map((cell) => cell.text).join(" ");
      if (/\bDate\b.*Narration.*Withdrawal.*Deposit.*Closing Balance/i.test(text)) {
        columns = [/^Date$/i, /^Narration$/i, /^Value\s*Date$/i, /^Withdrawal\b/i, /^Deposit\b/i, /^Closing\b/i]
          .map((label) => line.find((cell) => label.test(cell.text.trim())))
          .filter((cell): cell is StatementCell => cell !== undefined);
        if (columns.length !== 6 || columns.some((cell, i) => i > 0 && cell.x <= columns[i - 1].x)) return "";
        output.push(text);
        previous = undefined;
        continue;
      }
      if (!columns.length) {
        if (output.length && /^\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(text)) return "";
        continue;
      }
      const cells = columns.map(() => "");
      for (const cell of line) {
        let slot = columns.length - 1;
        while (slot >= 0 && cell.x < columns[slot].x - 5) slot--;
        if (slot >= 0) cells[slot] = [cells[slot], cell.text].filter(Boolean).join(" ");
      }
      if (/^\d{1,2}\/\d{1,2}\/\d{2,4}$/.test(cells[0])) {
        if (!cells[1] || !cells[2] || !cells[5]) return "";
        previous = cells;
        output.push(cells.map((value, i) => value || (i === 3 || i === 4 ? "0.00" : "")).join(" "));
      } else if (previous && cells[1] && cells.every((value, i) => i === 1 || !value)) {
        previous[1] += " " + cells[1];
        output[output.length - 1] = previous.map((value, i) => value || (i === 3 || i === 4 ? "0.00" : "")).join(" ");
      } else {
        previous = undefined;
        if (/^\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(text)) return "";
      }
    }
  }
  return output.join("\n");
}

/** Reads a text layout with withdrawal, deposit and running balance printed on each row. */
export function readHdfcStatement(text: string, currency: string): { rows: ParsedRow[]; closing: number } | null {
  if (currency !== "INR" || !/\bHDFC\s+Bank\b/i.test(text)) return null;
  const lines = text.split(/\r?\n/);
  const header = lines.findIndex((line) => /\bDate\b.*\bNarration\b.*Withdrawal.*Deposit.*Closing\s+Balance/i.test(line));
  if (header < 0) return null;
  const rows: ParsedRow[] = [];
  let closing: number | undefined;
  for (const [index, line] of lines.entries()) {
    if (index <= header || !/^\s*\d{1,2}\/\d{1,2}\/\d{2,4}\b/.test(line)) continue;
    const match = /^\s*(\d{1,2}\/\d{1,2}\/\d{2,4})\s+(.+?)\s+(\d{1,2}\/\d{1,2}\/\d{2,4})\s+([\d,.]+)\s+([\d,.]+)\s+(-?[\d,.]+)\s*$/.exec(line);
    if (!match || [match[4], match[5], match[6]].some((value) => !/^-?[\d,]+\.\d{2}$/.test(value))) return null;
    const date = parseStatementDate(match[1], "dmy");
    const debit = parseStatementAmount(match[4], currency);
    const credit = parseStatementAmount(match[5], currency);
    const balance = parseStatementAmount(match[6], currency);
    if (!date || debit === null || credit === null || balance === null || (debit === 0) === (credit === 0)) return null;
    const amount = credit - debit;
    if (closing !== undefined && balance - closing !== amount) return null;
    closing = balance;
    rows.push({ line: index + 1, date, description: match[2].replace(/\s+/g, " ").slice(0, 200), amount });
  }
  return closing === undefined ? null : { rows, closing };
}
