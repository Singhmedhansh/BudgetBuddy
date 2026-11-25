import { isChart, type Visual } from "./visuals";

/**
 * Keeps the words and the pictures of one answer telling the same story. The pictures are built in code from the verified
 * figures; the model is told what will be shown, and anything it still says that contradicts that is removed.
 */

/** What the model is told about the pictures that will sit under its answer. */
export function visualsNote(visuals: Visual[]): string {
  const charts = visuals.filter((v) => isChart(v));
  if (charts.length === 0)
    return "NO CHART is shown with this answer. Do not mention a chart or graph, do not say one is below, and do not offer to draw one.";
  const titles = charts
    .map((v) => ("title" in v && v.title ? `"${v.title}"` : v.type))
    .join(", ");
  return `A CHART is drawn under your answer from the verified figures: ${titles}. You may call it "the chart below". Never tell the person to copy the data into Excel, Google Sheets or any other tool to make a chart, and never say you cannot draw one.`;
}

/** Sentences that send the person elsewhere to make the chart Finn is already showing, or say Finn cannot make one. */
const WRONG_WHEN_CHART =
  /\b(excel|google sheets?|spreadsheet|numbers app|copy (?:this|the|that) (?:table|data|figures?)|paste (?:this|it|the)|make (?:your own|a) chart (?:in|with|using)|(?:cannot|can't|can not|unable to|not able to|don't|do not) (?:draw|create|make|show|generate|display|produce|render) (?:you )?(?:a |any )?(?:chart|graph|visual|plot|diagram))\b/i;
/** Sentences that point at a chart that is not there. */
const WRONG_WHEN_NO_CHART =
  /\b(?:chart|graph|plot|diagram|donut|pie)\b[^.!?]{0,40}\b(?:below|above|here|attached|shown|that follows|beneath)\b|\b(?:below|above|here is|here's|see|attached|shown in|as in) (?:is |in )?(?:the |a |this |my )?(?:chart|graph|plot|diagram|donut|pie)\b|\bI(?:'ve| have)? (?:drew|drawn|created|made|added|attached) (?:a |the )?(?:chart|graph)\b/i;

/**
 * The answer with any sentence removed that contradicts the pictures that really are shown. Returns what is left, which
 * may be empty (the caller then falls back to the verified summary).
 */
export function reconcileWithVisuals(text: string, visuals: Visual[]): { text: string; removed: number } {
  const bad = visuals.some((v) => isChart(v)) ? WRONG_WHEN_CHART : WRONG_WHEN_NO_CHART;
  const lines = text.split("\n");
  let removed = 0;
  const out: string[] = [];
  for (const line of lines) {
    // A line is split into sentences only to find the offending one; list items and table rows are judged whole.
    if (line.trimStart().startsWith("|")) {
      if (bad.test(line)) removed++;
      else out.push(line);
      continue;
    }
    const kept = line
      .split(/(?<=[.!?])\s+/)
      .filter((s) => {
        if (!bad.test(s)) return true;
        removed++;
        return false;
      });
    if (kept.length) out.push(kept.join(" "));
    else if (line.trim() === "") out.push(line);
  }
  return { text: out.join("\n").replace(/\n{3,}/g, "\n\n").trim(), removed };
}
