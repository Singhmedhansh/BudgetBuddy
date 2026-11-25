/**
 * Shaping the model's text so lists stay lists and a cut-off answer never ends mid-sentence. Pure, so it is tested, and
 * free of server-only imports so the chat page can use it too.
 */

/** "1.", "2)", "-", "•", "*" at the start of a line, with the space after it. */
const MARKER = /^(\s*(?:\d{1,2}[.)]|[-•*])\s+)/;
/** A number that starts a list item inside running text: " 2. Save". */
const INLINE_ITEM = /(?<=^|\s)(\d{1,2})[.)]\s+(?=[\p{L}"'(*₹$])/gu;

/**
 * Puts each step of a numbered list on its own line.
 *   "Next step: 1. Save 10%. 2. Review monthly."  ->  "Next step:\n1. Save 10%.\n2. Review monthly."
 * A bare marker line ("1." then the text on the next line) is joined back to its text. Only runs that count up from 1 are
 * treated as lists, so a stray "2026." or "see 3. below" is left alone.
 */
export function normalizeLists(text: string): string {
  const joined = text.replace(/^(\s*\d{1,2}[.)])[ \t]*\n+(?=\S)/gm, "$1 ");
  const hits: { n: number; at: number }[] = [];
  for (const m of joined.matchAll(INLINE_ITEM)) hits.push({ n: Number(m[1]), at: m.index ?? 0 });
  const breaks: number[] = [];
  let expected = 0;
  let run: number[] = [];
  const close = () => {
    if (run.length >= 2) breaks.push(...run);
    run = [];
    expected = 0;
  };
  for (const h of hits) {
    if (h.n === 1) {
      close();
      run = [h.at];
      expected = 2;
    } else if (expected && h.n === expected) {
      run.push(h.at);
      expected++;
    }
  }
  close();
  if (breaks.length === 0) return joined;
  let out = "";
  let prev = 0;
  for (const at of breaks.sort((a, b) => a - b)) {
    const before = joined.slice(prev, at).replace(/[ \t]+$/, "");
    out += before + (before === "" || before.endsWith("\n") ? "" : "\n");
    prev = at;
  }
  return out + joined.slice(prev);
}

/**
 * The units of an answer that are checked one at a time: sentences, list items, table rows and headings. A list marker
 * stays with its item ("2. Save 10% of income." is one unit), so a dropped item never leaves a bare "2." behind.
 */
export function splitUnits(text: string): string[] {
  const out: string[] = [];
  for (const raw of normalizeLists(text).split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    if (line.startsWith("|") || line.startsWith("#")) {
      out.push(line);
      continue;
    }
    const marker = MARKER.exec(line)?.[1] ?? "";
    const pieces = line
      .slice(marker.length)
      .split(/(?<=[.!?])\s+/)
      .map((p) => p.trim())
      .filter(Boolean);
    if (pieces.length === 0) continue;
    pieces[0] = marker.trimStart() + pieces[0];
    out.push(...pieces);
  }
  return out;
}

/** The last place a sentence ends in a line, or -1. A "." inside a number ("1.5") does not end one. */
function lastSentenceEnd(line: string): number {
  let end = -1;
  for (const m of line.matchAll(/[.!?]["')\]*_]*(?=\s|$)/g))
    end = (m.index ?? 0) + m[0].length;
  return end;
}

/**
 * An answer the model stopped writing because it hit its length limit, cut back to the last complete sentence or list
 * item. A trailing "Next step:" with nothing after it, a bare "2.", a half table row and an unclosed ** are removed.
 * Returns "" when nothing complete is left.
 */
export function trimTruncated(text: string): string {
  const lines = normalizeLists(text)
    .split("\n")
    .map((l) => l.replace(/\s+$/, ""));
  while (lines.length) {
    const last = lines[lines.length - 1].trim();
    if (!last) {
      lines.pop();
      continue;
    }
    // a bare list marker, a half table row, a heading or a lead-in with nothing after it
    if (/^(\d{1,2}[.)]|[-•*])$/.test(last) || (last.startsWith("|") && !last.endsWith("|")) || /^#{1,4}\s/.test(last) || /[:：]$/.test(last)) {
      lines.pop();
      continue;
    }
    if (last.startsWith("|")) break; // a complete table row
    const end = lastSentenceEnd(last);
    if (end === -1) {
      lines.pop(); // a fragment: no sentence in this line was finished
      continue;
    }
    lines[lines.length - 1] = last.slice(0, end);
    // a list item whose text was cut to nothing
    if (/^(\d{1,2}[.)]|[-•*])$/.test(lines[lines.length - 1].trim())) {
      lines.pop();
      continue;
    }
    break;
  }
  let t = lines.join("\n").trim();
  if ((t.match(/\*\*/g) ?? []).length % 2 === 1) t = t.slice(0, t.lastIndexOf("**")).trimEnd();
  return t;
}
