import { BRAND } from "@/config/brand";
import { absoluteUrl } from "@/config/seo";
import { GUIDES } from "@/content/guides";
import { TOOLS } from "@/content/tools";

/**
 * llms.txt (https://llmstxt.org/): a plain-text map of the public site for AI search engines, which often read
 * pages without running scripts. It lists only public pages, and says only what the product does today.
 */
export function GET() {
  const lines = [
    `# ${BRAND.name}`,
    "",
    `> ${BRAND.name} is an expense tracker and budget app with an AI assistant called Finn. People record spending by typing it in plain words, import CSV or PDF bank statements, set budgets, get bill reminders by email and track savings goals, in 38 currencies. It is free to start.`,
    "",
    "## Product",
    `- [Expense tracker](${absoluteUrl("/expense-tracker")}): record spending in plain words and see it by category, merchant and month.`,
    `- [Budget planner](${absoluteUrl("/budget-planner")}): monthly limits by category with a warning before they are crossed.`,
    `- [Bank statement import](${absoluteUrl("/bank-statement-import")}): CSV and PDF statements, including password-protected PDFs.`,
    `- [Pricing](${absoluteUrl("/pricing")}): the free plan and what FinTrack One adds.`,
    `- [Security](${absoluteUrl("/security")}): how records are protected.`,
    "",
    "## Free calculators",
    ...TOOLS.map((t) => `- [${t.name}](${absoluteUrl(`/tools/${t.slug}`)}): ${t.description}`),
    `- [In-hand salary by CTC](${absoluteUrl("/salary")}): monthly take-home pay for every CTC from 3 to 50 LPA under India's new tax regime.`,
    `- [Loan EMI table](${absoluteUrl("/emi")}): monthly EMIs for common personal, home, car and education loans in India.`,
    `- [SIP return table](${absoluteUrl("/sip")}): what monthly SIPs from ₹500 to ₹50,000 could grow to over 10, 15 and 20 years.`,
    `- [Bank statement import by bank](${absoluteUrl("/bank-statement-import")}): importing HDFC Bank, ICICI Bank, SBI, Axis Bank and Kotak Mahindra Bank statements.`,
    "",
    `- [Calculators for the UK, US, Canada and Australia](${absoluteUrl("/tools")}): the budget, savings goal and emergency fund calculators in local currency.`,
    "",
    "## Comparisons",
    `- [Budget app alternatives](${absoluteUrl("/alternatives")}): alternatives to Mint, YNAB, Goodbudget, Spendee, Splitwise, Walnut and Money Manager, with prices from each app's own site.`,
    "",
    "## Guides",
    ...GUIDES.map((g) => `- [${g.title}](${absoluteUrl(`/guides/${g.slug}`)}): ${g.description}`),
    "",
    "## Help",
    `- [Help Centre](${absoluteUrl("/help")}): how each part of the product works.`,
    `- [Contact](${absoluteUrl("/contact")}): questions go to the support team.`,
    "",
  ];
  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=86400" } });
}
