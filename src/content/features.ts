import type { Block } from "@/content/help/articles";
import { AI_ALLOWANCE } from "@/config/plans";

/** The public feature pages. Every statement here must describe something the app does today. */
export type FeatureKey = "expenseTracker" | "budgetPlanner" | "statementImport";

export type FeatureContent = {
  heading: string;
  intro: string;
  sections: { heading: string; blocks: Block[] }[];
};

export const FEATURE_PAGES: Record<FeatureKey, FeatureContent> = {
  expenseTracker: {
    heading: "An expense tracker you can talk to",
    intro: "Type what you spent in plain words and Finn records it. Your accounts, categories and totals stay in one place.",
    sections: [
      {
        heading: "Three ways to record spending",
        blocks: [
          {
            t: "list",
            items: [
              "Tell Finn: \"400 on food\" or \"200 auto, 150 chai yesterday\". Quick records never count against Finn's message allowance.",
              "Add it yourself, with the amount, account, category, merchant and date.",
              "[Import a bank statement](/bank-statement-import) and review every row before it is saved.",
            ],
          },
        ],
      },
      {
        heading: "Totals that match what happened",
        blocks: [
          { t: "p", text: "Money moved between your own accounts and credit card repayments are transfers, so they are never counted as spending. A refund reduces spending in the same category instead of counting as income." },
          { t: "p", text: "Analytics shows spending by category, merchant and month, with the transactions behind each number. See [how the totals are worked out](/help/how-totals-work)." },
        ],
      },
      {
        heading: "Ask about your own money",
        blocks: [
          { t: "p", text: `Ask Finn "Where did my money go this month?" and the answer comes from your records. The free plan includes ${AI_ALLOWANCE.free.questionsPerWindow} messages every ${AI_ALLOWANCE.free.windowHours} hours.` },
          { t: "note", text: "FinTrack does not connect to your bank. You record transactions yourself or import a statement." },
        ],
      },
    ],
  },
  budgetPlanner: {
    heading: "A budget planner that shows what is left",
    intro: "Set a monthly limit for the categories you want to watch, and get a warning before you cross it.",
    sections: [
      {
        heading: "Set up a monthly budget",
        blocks: [
          {
            t: "steps",
            items: [
              "Enter a monthly limit for each category you care about. Leave the rest blank.",
              "Choose when to be warned. The default is 80% of the limit.",
              "Turn on rollover for a category if unspent money should carry into next month.",
              "Record spending as you go and see what remains.",
            ],
          },
          { t: "p", text: "Read [how budget figures are calculated](/help/how-budgets-work)." },
        ],
      },
      {
        heading: "Plan for more than this month",
        blocks: [
          {
            t: "list",
            items: [
              "Savings goals with a target and an optional deadline.",
              "Bills and subscriptions with their due dates, on one calendar.",
              "A payoff planner for loans and credit cards.",
            ],
          },
          { t: "p", text: "Budgets and savings goals are part of the free plan." },
        ],
      },
    ],
  },
  statementImport: {
    heading: "Import your bank statement into an expense tracker",
    intro: "Upload a CSV or PDF statement, including a password-protected one, and check every row before anything is saved.",
    sections: [
      {
        heading: "How an import works",
        blocks: [
          {
            t: "steps",
            items: [
              "Download a statement from your bank as CSV or PDF.",
              "Choose the account it belongs to and upload the file. For a locked PDF, type its password.",
              "Review the rows, untick any you do not want and fix categories.",
              "Confirm the import.",
            ],
          },
        ],
      },
      {
        heading: "Checks before anything is saved",
        blocks: [
          {
            t: "list",
            items: [
              "Importing the same file again skips rows already imported.",
              "A row that matches a transaction you typed in is flagged as a possible duplicate.",
              "If the statement prints a closing balance, FinTrack compares it with your account and offers one adjustment to match.",
            ],
          },
        ],
      },
      {
        heading: "Your file and your password",
        blocks: [
          { t: "p", text: "A PDF password opens the file in memory for that one import and is never saved, logged or sent to an AI. The text of a PDF statement is read by an AI, and every date, amount and description is then checked against the file. A CSV is read entirely on our servers." },
          { t: "p", text: "For new merchants an AI suggests one of your categories from the description alone, never the amount." },
          { t: "note", text: "Files up to 4 MB. PDFs must be text statements of up to 30 pages, not scans or photos. Excel files are not supported; save them as CSV. Full steps are in [the import guide](/help/import-a-statement)." },
        ],
      },
    ],
  },
};
