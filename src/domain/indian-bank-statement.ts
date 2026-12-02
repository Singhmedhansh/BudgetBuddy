import { parseStatementAmount, parseStatementDate, type ParsedRow } from "./statement";

const DECIMAL = String.raw`[\d,]+\.\d{2}`;
const DATE = String.raw`(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}-[A-Za-z]{3}-\d{2,4})`;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function statementDay(raw: string) {
  const named = /^(\d{1,2})-([A-Za-z]{3})-(\d{2,4})$/.exec(raw);
  if (!named) return parseStatementDate(raw.replaceAll("-", "/"), "dmy");
  const month = MONTHS.indexOf(named[2].toLowerCase()) + 1;
  return month ? parseStatementDate(`${named[1]}/${month}/${named[3]}`, "dmy") : null;
}

/** Read only layouts whose printed columns and running balance make each amount unambiguous. */
export function readIndianBankStatement(text: string, currency: string): { rows: ParsedRow[]; closing: number } | null {
  if (currency !== "INR") return null;
  const lines = text.split(/\r?\n/);
  const debitCredit = /\b(?:state bank of india|sbi|icici bank|axis bank|kotak mahindra bank)\b/i.test(text);
  if (!debitCredit) return null;
  const splitHeader = /\bdate\b.*\b(?:description|particulars|narration)\b.*\b(?:debit|withdrawals?)\b.*\b(?:credit|deposits?)\b.*\bbalance\b/i;
  const markedHeader = /\bdate\b.*\b(?:description|particulars|narration)\b.*\bamount\b.*\bbalance\b/i;
  const header = lines.findIndex((line) => splitHeader.test(line) || markedHeader.test(line));
  if (header < 0) return null;
  const split = splitHeader.test(lines[header]);
  const splitRow = new RegExp(String.raw`^(${DATE})\s+(.+?)\s+(${DECIMAL}|-)\s+(${DECIMAL}|-)\s+(-?${DECIMAL})$`, "i");
  const markedRow = new RegExp(String.raw`^(${DATE})\s+(.+?)\s+(${DECIMAL})\s*(DR|CR)\s+(-?${DECIMAL})(?:\s*(DR|CR))?$`, "i");
  const datePrefix = new RegExp(String.raw`^${DATE}\b`, "i");
  const openingPattern = new RegExp(String.raw`^opening\s+balance\s*:?\s*(-?${DECIMAL})(?:\s*(DR|CR))?$`, "i");
  const closingPattern = new RegExp(String.raw`^closing\s+balance\s*:?\s*(-?${DECIMAL})(?:\s*(DR|CR))?$`, "i");
  const balanceOf = (raw: string, sign?: string) => parseStatementAmount(sign?.toUpperCase() === "DR" ? `-${raw}` : raw, currency);
  let closing: number | undefined;
  let checkedFirst = false;
  let declaredClosing: number | undefined;
  const rows: ParsedRow[] = [];
  for (const [index, raw] of lines.entries()) {
    const line = raw.trim();
    if (!rows.length) {
      const opening = openingPattern.exec(line);
      if (opening) {
        const balance = balanceOf(opening[1], opening[2]);
        if (balance === null || (closing !== undefined && closing !== balance)) return null;
        closing = balance;
        checkedFirst = true;
        continue;
      }
    }
    if (index <= header) continue;
    const footer = closingPattern.exec(line);
    if (footer) {
      const balance = balanceOf(footer[1], footer[2]);
      if (balance === null) return null;
      declaredClosing = balance;
      continue;
    }
    if (!datePrefix.test(line)) continue;
    const match = (split ? splitRow : markedRow).exec(line);
    if (!match || declaredClosing !== undefined) return null;
    const date = statementDay(match[1]);
    const first = match[3] === "-" ? 0 : parseStatementAmount(match[3], currency);
    const second = split ? match[4] === "-" ? 0 : parseStatementAmount(match[4], currency) : 0;
    const balance = balanceOf(match[5], match[6]);
    if (!date || first === null || second === null || balance === null || (split && (first === 0) === (second === 0))) return null;
    const amount = split ? second - first : first * (match[4].toUpperCase() === "DR" ? -1 : 1);
    if (!amount || (closing !== undefined && balance - closing !== amount) || (rows.length && date < rows[rows.length - 1].date)) return null;
    closing = balance;
    rows.push({ line: index + 1, date, description: match[2].replace(/\s+/g, " ").slice(0, 200), amount });
  }
  return closing !== undefined && (checkedFirst ? rows.length >= 1 : rows.length >= 2) &&
    (declaredClosing === undefined || declaredClosing === closing) ? { rows, closing } : null;
}
