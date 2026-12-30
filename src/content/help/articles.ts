import { AI_ALLOWANCE, TRIAL_DAYS } from "@/config/plans";

/**
 * Help Centre content. Articles describe only what FinTrack does today, in enough detail that someone can predict exactly
 * what a screen will show: how each number is worked out, with a worked example, and the edge cases. When a feature
 * changes, its article changes in the same commit. Inline links use [label](/internal/path) and are rendered as internal
 * links only. Worked examples use made-up figures and say so.
 */
export type Block =
  | { t: "p"; text: string }
  | { t: "steps"; items: string[] }
  | { t: "list"; items: string[] }
  | { t: "note"; text: string };

export interface Article {
  slug: string;
  title: string;
  category: CategoryId;
  summary: string;
  keywords: string[];
  body: Block[];
  /** App destination that does what the article describes. */
  destination?: { label: string; href: string };
  related?: string[];
}

export type CategoryId = "finn" | "getting-started" | "accounts" | "transactions" | "budgets" | "planning" | "numbers" | "security";

const FREE = AI_ALLOWANCE.free;
const ONE = AI_ALLOWANCE.pro;

export const CATEGORIES: { id: CategoryId; title: string; blurb: string }[] = [
  { id: "finn", title: "Finn, your money assistant", blurb: "Record by typing, ask about your money, and how Finn keeps its numbers right." },
  { id: "getting-started", title: "Getting started", blurb: "Set up your first account, transaction and budget." },
  { id: "accounts", title: "Accounts", blurb: "Where your money is kept, and what the balances mean." },
  { id: "transactions", title: "Transactions", blurb: "Record, import, find, transfer and reverse." },
  { id: "budgets", title: "Budgets", blurb: "Monthly limits, warnings and rollover, with worked examples." },
  { id: "planning", title: "Goals, bills and debt", blurb: "Savings goals, recurring payments, the calendar and paying down loans." },
  { id: "numbers", title: "Understanding your numbers", blurb: "How each figure on your dashboard is worked out." },
  { id: "security", title: "Account and security", blurb: "Passwords, sessions, your data, plans and contacting support." },
];

export const ARTICLES: Article[] = [
  // ───────────── Finn ─────────────
  {
    slug: "meet-finn",
    title: "What Finn can do",
    category: "finn",
    summary: "Record money in plain words, ask about your own spending, work out plans, and learn money topics.",
    keywords: ["finn", "assistant", "ai", "chat", "ask", "chatbot", "what can finn do", "help me"],
    destination: { label: "Open Finn", href: "/app/assistant" },
    related: ["record-with-finn", "how-finn-checks-numbers", "finn-allowance"],
    body: [
      { t: "p", text: "Finn is the assistant at the heart of FinTrack. It works from your own records, so its answers are about your money, not averages. Open it from [Finn](/app/assistant) in the menu." },
      {
        t: "list",
        items: [
          "Record: type \"400 on food\" or \"rent 15k paid\" and Finn records it in the right category and account. Several at once work too: \"200 auto, 150 chai yesterday\".",
          "Ask about your money: \"Where did my money go this month?\", \"Am I over my food budget?\", \"Which subscriptions renew this week?\", \"How long until my trip fund is full?\". Answers are built from your own records. Charts in the answers are part of FinTrack One.",
          "Plan: EMIs, SIP growth, how much to save each month for a goal, or what happens if you spend 10% less. The arithmetic is done by code, and Finn explains the result.",
          "Learn: what a SIP is, how a credit score works, old or new tax regime. General, plain-language answers for your country.",
          "Read a document: attach a statement, salary slip or loan sheet (PDF, CSV or text, up to 3 MB) and ask about it. It is read for that question only and not stored.",
        ],
      },
      { t: "note", text: "Finn gives general guidance and education. It is not a SEBI-registered adviser and never tells you to buy or sell a specific stock, fund or policy." },
    ],
  },
  {
    slug: "record-with-finn",
    title: "Record spending by typing to Finn",
    category: "finn",
    summary: "The phrases Finn understands, how it picks the category, account and date, and how to undo.",
    keywords: ["quick record", "type expense", "spent", "log expense", "400 on food", "voice", "undo finn", "auto save", "chai"],
    destination: { label: "Open Finn", href: "/app/assistant" },
    related: ["meet-finn", "record-a-transaction", "reverse-a-transaction"],
    body: [
      { t: "p", text: "Short spending messages are understood by FinTrack's own code, not by an AI, so they are instant and never count against your Finn allowance." },
      {
        t: "list",
        items: [
          "Amounts: 400, ₹1,200, Rs. 250, 15k (15,000), 2.5k, 1 lakh, and words like \"four hundred\".",
          "Several items in one message, separated by commas, \"and\", \"+\" or new lines: \"200 auto, 150 chai\" becomes two entries.",
          "Dates: today unless you say otherwise. \"yesterday\", \"day before yesterday\", a weekday (\"monday\"), \"last friday\", or a date like \"12 nov\". A future date is never used.",
          "Income: words like salary, received, credited or refund make it income instead of an expense.",
          "Category: picked from the words you used, matched to your own categories (\"chai\", \"swiggy\" and \"zomato\" go to food or dining; \"auto\", \"uber\" and \"petrol\" to transport). If Finn is not sure, it asks, or leaves the category for you to pick on the card.",
          "Account: the one you name (\"on card\", \"from cash\", \"via wallet\"); otherwise your main bank account.",
        ],
      },
      { t: "p", text: "Finn shows a card with each entry before saving. You can change the amount, category, account or date, then save. After saving, Undo reverses the entry; it is available for 24 hours on entries Finn added." },
      { t: "p", text: "Want it faster? In Finn's settings, turn on \"Save quick records without asking\": quick records are then saved straight away, still with Undo on the card." },
      { t: "note", text: "Messages that sound like plans (\"I want to save 5k\", \"should I spend 2,000 on shoes?\") are treated as questions, not records." },
    ],
  },
  {
    slug: "how-finn-checks-numbers",
    title: "How Finn keeps its numbers right",
    category: "finn",
    summary: "Numbers come from your records, words come from the model, and every figure is checked before you see it.",
    keywords: ["accurate", "wrong number", "hallucinate", "made up", "trust finn", "correct", "check figures", "finn wrong"],
    related: ["meet-finn", "how-totals-work", "finn-and-your-data"],
    body: [
      { t: "p", text: "A chatbot that guesses is fine for recipes. For money it is not, so Finn is built differently from a general chatbot:" },
      {
        t: "steps",
        items: [
          "FinTrack's code works out the figures your question needs from your ledger: totals by category, budget remaining, bills due, goal progress, forecasts.",
          "Only those figures, labelled, are given to the AI model, with the rule that it may not use any other number about your money.",
          "Before the answer reaches you, every amount in it is compared with the figures code calculated (and any figures you typed yourself). A sentence with a number that does not match is removed.",
          "If too little survives, Finn shows what your records say instead of an unchecked answer.",
        ],
      },
      { t: "p", text: "Example (made-up figures): you ask \"Can I afford a ₹7,000 monitor?\". Code calculates that after this month's remaining bills you have ₹18,400 left to spend. The model writes \"Yes, it would leave ₹11,400\"; ₹11,400 is checked as 18,400 minus 7,000 before it is shown." },
      { t: "note", text: "Finn's figures are only as complete as your records. If something has not been recorded yet, Finn cannot know about it." },
    ],
  },
  {
    slug: "finn-allowance",
    title: "Finn's message allowance",
    category: "finn",
    summary: `${FREE.questionsPerWindow} messages every ${FREE.windowHours} hours on the free plan, ${ONE.questionsPerWindow} on FinTrack One. Recording spends never counts.`,
    keywords: ["limit", "allowance", "messages left", "out of messages", "quota", "how many questions", "5 hours", "finn limit"],
    destination: { label: "See plans", href: "/app/billing" },
    related: ["meet-finn", "plans-and-billing"],
    body: [
      {
        t: "list",
        items: [
          `FinTrack Free: ${FREE.questionsPerWindow} messages in any rolling ${FREE.windowHours} hours, up to ${FREE.questionsPerDay} a day.`,
          `FinTrack One: ${ONE.questionsPerWindow} messages in any rolling ${ONE.windowHours} hours, up to ${ONE.questionsPerDay} a day, with charts.`,
          "Quick records (\"400 on food\") never count, on any plan, however many you send.",
          `A rolling window means each message frees up ${FREE.windowHours} hours after you sent it. The meter above the message box shows how many you have left and when the next one frees up.`,
          "If you used the two free tries on the home page before signing up, they count as two messages in your first window.",
        ],
      },
      { t: "p", text: "When you run out, you can still record spending by typing; only questions wait until messages free up. These limits keep Finn free to run for everyone, because it uses free AI services." },
    ],
  },
  {
    slug: "finn-and-your-data",
    title: "What Finn sends, and to whom",
    category: "finn",
    summary: "Which figures leave FinTrack when you ask Finn something, which AI providers receive them, and what never does.",
    keywords: ["finn privacy", "ai provider", "data sent", "gemini", "groq", "is finn safe", "who sees my data"],
    related: ["how-finn-checks-numbers", "account-security"],
    body: [
      {
        t: "list",
        items: [
          "Quick records are handled by FinTrack's own code. Nothing goes to an AI.",
          "A question about your own money sends only the figures that question needs, the names you gave things in your records (accounts, categories, merchants, bills, goals) and the last few messages of the chat. Never your own name, email, phone number, password or payment details.",
          "Those questions go to Groq, Google Gemini or Cloudflare Workers AI, whichever is available.",
          "A general question with nothing about you in it goes to the same three, with none of your records.",
          "Your chats are saved in your account so you can return to them. Delete any chat from Finn and it is gone.",
        ],
      },
      { t: "note", text: "Google's free Gemini service may use what it receives to improve its products. Full details are in the [Privacy Policy](/legal/privacy)." },
    ],
  },

  // ───────────── Getting started ─────────────
  {
    slug: "getting-started",
    title: "Set up FinTrack in a few minutes",
    category: "getting-started",
    summary: "The shortest path from a new account to a dashboard you can trust.",
    keywords: ["start", "begin", "setup", "first", "onboarding", "new"],
    destination: { label: "Open the dashboard", href: "/app" },
    related: ["add-an-account", "record-with-finn", "import-a-statement", "create-a-budget", "light-and-dark-theme"],
    body: [
      { t: "p", text: "After you sign up, setup asks two short questions and then lets you add your first account. You can skip a step and come back; setup resumes where you left off." },
      {
        t: "steps",
        items: [
          "Choose the profile that fits you (student, working professional, household). It only picks your starting categories; you can rename, add or archive any of them later.",
          "Choose your currency and timezone. The timezone decides which day and month every transaction belongs to.",
          "Add your main bank account with its balance as it is today, then any cash, wallet or credit card you use.",
          "Bring in recent history: import last month's bank statement from [Import and export](/app/import), or just start telling Finn what you spend.",
          "Create a monthly budget for the two or three categories you most want to watch, from [Budgets](/app/budgets/new).",
          "Add rent, EMIs and subscriptions in [Bills](/app/bills) so the forecast and calendar know what is coming.",
        ],
      },
      { t: "p", text: "Want to look around first? Load the sample household from Settings, Data and privacy: three months of fictional transactions, budgets and bills in its own space, removable in one click." },
      { t: "note", text: "FinTrack does not connect to your bank. Balances come from what you enter, import and record, which is why starting balances matter." },
    ],
  },

  // ───────────── Accounts ─────────────
  {
    slug: "add-an-account",
    title: "Add an account",
    category: "accounts",
    summary: "Create a bank account, cash, wallet, credit card or loan with its starting balance, and choose the right type.",
    keywords: ["account", "bank", "wallet", "cash", "card", "credit card", "balance", "opening balance", "savings"],
    destination: { label: "Add an account", href: "/app/accounts/new" },
    related: ["balances-explained", "transfers-and-card-repayments", "debt-payoff"],
    body: [
      { t: "steps", items: ["Open [Accounts](/app/accounts) and choose Add account.", "Name it the way you think of it (\"HDFC salary\", \"Paytm wallet\").", "Choose a type such as Savings, Checking / current account, Cash, Wallet, Credit card or Loan.", "Enter the balance as it is today. For a credit card or loan, enter the amount you owe as a positive number."] },
      {
        t: "list",
        items: [
          "Savings, Current, Cash and Wallet are money you hold. They add to your net worth and to the cash the forecast starts from.",
          "Credit cards, loans and other liabilities are money you owe. They reduce your net worth and appear in the debt payoff planner.",
          "The type matters for totals: paying a card from your bank is a transfer, not spending, only if the card is set up as a Credit card account.",
        ],
      },
      { t: "note", text: "The starting balance is recorded as an opening balance. It is not income and does not change this month's income or spending." },
    ],
  },
  {
    slug: "balances-explained",
    title: "Why a balance may differ from your bank",
    category: "accounts",
    summary: "Balances are calculated from your records. How to find a difference and match your bank in one step.",
    keywords: ["balance", "bank balance", "live", "reconcile", "wrong balance", "mismatch", "doesn't match", "match statement"],
    related: ["add-an-account", "import-a-statement", "reverse-a-transaction"],
    body: [
      { t: "p", text: "An account balance is the opening balance you entered plus every posted transaction since, including reversals. Entries dated before the day you entered an opening balance show in reports but do not change the balance, because that figure already included them. FinTrack never reads your bank, so the balance here differs from your bank whenever something has not been recorded." },
      { t: "p", text: "Example (made-up figures): opening balance ₹20,000, salary ₹65,000 received, rent ₹15,000 and ₹8,250 of other spending recorded. FinTrack shows 20,000 + 65,000 − 15,000 − 8,250 = ₹61,750." },
      { t: "p", text: "Finding a difference:" },
      { t: "list", items: ["Check that every recent transaction is in [Transactions](/app/transactions), filtered to that account.", "Check transfers: money moved between your own accounts must be recorded as one transfer, not as an expense and an income.", "Check card repayments: they are transfers from the bank to the card.", "If a transaction was recorded wrongly, reverse it and record it again."] },
      { t: "p", text: "The fastest fix: import a statement that prints a closing balance. After the import, FinTrack compares the bank's closing balance with its own figure on that date and, if they differ, offers one adjustment labelled \"Balance matched to bank statement\", which you can reverse later." },
    ],
  },

  // ───────────── Transactions ─────────────
  {
    slug: "record-a-transaction",
    title: "Record an expense or income",
    category: "transactions",
    summary: "Add a transaction with a category, account, date and merchant, or simply tell Finn.",
    keywords: ["add", "record", "expense", "income", "spend", "new transaction", "enter"],
    destination: { label: "Add a transaction", href: "/app/transactions/new" },
    related: ["record-with-finn", "transfers-and-card-repayments", "reverse-a-transaction"],
    body: [
      { t: "steps", items: ["Choose Add transaction from the menu.", "Pick expense, income or transfer and enter the amount.", "Choose the account and category, and add a merchant if you want merchant reports.", "Choose the date: today or earlier.", "Save."] },
      {
        t: "list",
        items: [
          "Amounts use your currency's decimals: 250.50 is valid for rupees, and 250.555 is rejected rather than rounded silently.",
          "Future dates are not accepted for recorded transactions; use Bills or Expected income for things that have not happened yet.",
          "Adding a merchant (\"Swiggy\", \"BigBasket\") powers merchant totals in Analytics and helps imports suggest the same category next time.",
          "A refund is recorded against the original purchase from that transaction, so it reduces spending in the same category instead of counting as income.",
        ],
      },
      { t: "note", text: "Quicker: type \"340 swiggy\" to Finn. Quick records never count against Finn's allowance." },
    ],
  },
  {
    slug: "transfers-and-card-repayments",
    title: "Transfers and credit card repayments",
    category: "transactions",
    summary: "Moving money between your own accounts is not spending. How to record it so nothing is counted twice.",
    keywords: ["transfer", "move money", "pay my credit card", "pay credit card", "credit card payment", "repay", "repayment", "pay card", "between accounts", "double count"],
    related: ["how-totals-work", "record-a-transaction", "debt-payoff"],
    body: [
      { t: "p", text: "A transfer moves money from one of your accounts to another. It changes both balances but is neither income nor spending, so your monthly totals stay correct." },
      { t: "p", text: "Example (made-up figures): you buy groceries for ₹2,000 on your credit card on the 5th, then pay the card bill of ₹2,000 from your bank on the 20th. Spending this month is ₹2,000, counted once, on the 5th. The payment on the 20th is a transfer: your bank goes down ₹2,000 and what you owe on the card goes down ₹2,000." },
      { t: "steps", items: ["Choose Add transaction and select Transfer.", "Pick the account the money leaves and the account it goes to.", "For a card or loan repayment, the card or loan is the account it goes to."] },
      { t: "note", text: "If you recorded a card payment as an expense, spending is counted twice. Reverse it and record it again as a transfer." },
    ],
  },
  {
    slug: "reverse-a-transaction",
    title: "Reverse a transaction",
    category: "transactions",
    summary: "Recorded transactions are never deleted. Reversing adds an offsetting entry, so your history stays honest.",
    keywords: ["delete", "undo", "remove", "mistake", "wrong", "reverse", "cancel", "edit", "correct"],
    destination: { label: "Go to Transactions", href: "/app/transactions" },
    related: ["record-a-transaction", "balances-explained"],
    body: [
      { t: "p", text: "FinTrack is a ledger: like an accountant's books, a recorded entry is never erased or changed. A mistake is corrected with a reversal, so every past report can always be explained." },
      { t: "steps", items: ["Open [Transactions](/app/transactions). Search by merchant, note, or exact amount. For example, searching 250.50 can find a 250.50 payment.", "Choose Reverse next to the transaction, then confirm.", "Record the correct transaction, if there is one. The reversal shows the original merchant or note so you can find the pair."] },
      { t: "list", items: ["The original stays in the list marked Reversed, and a reversal entry with the same date offsets it exactly, so the month it was recorded in is the one corrected.", "Balances, budgets, analytics and the forecast are corrected straight away.", "A transaction can be reversed once. Undo on a card Finn added does the same thing.", "To fix a wrong amount, date, account or category, choose Edit. FinTrack reverses the entry and adds the corrected one together."] },
    ],
  },
  {
    slug: "import-a-statement",
    title: "Import a CSV or PDF bank statement",
    category: "transactions",
    summary: "Bring in a CSV or PDF statement, open locked PDFs with their password, review every row, then match your balance.",
    keywords: ["import", "csv", "statement", "upload", "bank statement", "pdf", "password", "locked pdf", "excel", "export", "download", "backup", "duplicate", "duplicates"],
    destination: { label: "Import a statement", href: "/app/import" },
    related: ["balances-explained", "record-a-transaction"],
    body: [
      { t: "steps", items: ["Download a statement from your bank's website or app as CSV or PDF (PDF statements emailed by your bank work too).", "Open [Import and export](/app/import) and choose the account the statement is for.", "Choose the file. If it is a password-protected PDF, type its password.", "Choose how dates are written (day first or month first) and, for a single Amount column, what a positive number means.", "Review the rows: untick anything you do not want and fix categories.", "Choose Confirm and import."] },
      { t: "p", text: "Password-protected PDFs: most Indian banks lock e-statements, often with part of your name and your date of birth, or your customer ID; the email the statement came with usually says which. The password opens the file in memory for that one import and is never saved, logged or sent to an AI." },
      {
        t: "list",
        items: [
          "CSV: needs a header row with Date, Description and Amount, or separate Debit and Credit columns. Read entirely on our servers.",
          "PDF: must be a text PDF from your bank (not a scan or photo), up to 30 pages. Its text is read by an AI, and every date, amount and description is checked against the file; anything not found is dropped and listed.",
          "Nothing is saved until you confirm. Unreadable rows are listed with the reason and can be downloaded as a CSV.",
          "Importing the same file again skips rows already imported. Two genuine identical purchases in one file both import.",
          "A row matching a transaction you entered by hand (same account, date and amount) is flagged as a possible duplicate and left out until you tick it.",
          "Categories come from how you categorised the same merchant before; for new merchants the AI suggests one of your categories (only descriptions are sent, never amounts). Those rows say \"Suggested by AI, please check\".",
        ],
      },
      { t: "p", text: "Matching your bank balance: if the statement prints a closing balance, FinTrack reads it with its own code and shows it on the review screen. After the import, if your account in FinTrack differs from the bank's figure on the statement's last date, one click adds an adjustment so they match." },
      { t: "note", text: "Files up to 4 MB. Excel (.xlsx) is not supported; save it as CSV. You can export everything from the same page at any time, free on every plan." },
    ],
  },
  {
    slug: "find-spending",
    title: "Find your spending on a category or merchant",
    category: "transactions",
    summary: "Use search and filters, Analytics or Finn to see what you spent on groceries or anything else.",
    keywords: ["grocery", "groceries", "see spending", "category spending", "search", "filter", "find transaction", "merchant", "how much did i spend"],
    destination: { label: "Search transactions", href: "/app/transactions" },
    related: ["analytics-explained", "create-a-budget"],
    body: [
      { t: "steps", items: ["Open [Transactions](/app/transactions).", "Type a merchant or note in Search, or pick a type or account.", "To see one category, such as Groceries, choose it in the Category filter and press Apply."] },
      { t: "list", items: ["[Analytics](/app/analytics) shows totals by category and merchant for any period, with the transactions behind each number.", "Your [budget](/app/budgets) page shows what you have spent in each budgeted category this month.", "Or ask Finn: \"How much did I spend on groceries in October?\"", "Search also matches an exact amount: type 250.50 to find a payment of that amount, as well as any merchant or note that contains it.", "In Analytics, choose a category or an account name to open the transactions behind that number, for the same period.", "Reversed entries stay in the list, marked Reversed, and the reversal says which transaction it cancelled, so a refund or a correction is easy to trace."] },
    ],
  },

  // ───────────── Budgets ─────────────
  {
    slug: "create-a-budget",
    title: "Create a monthly budget",
    category: "budgets",
    summary: "Set a limit for the categories you want to watch, choose when to be warned, and see what is left.",
    keywords: ["budget", "limit", "monthly", "plan", "allocate", "category limit", "set budget", "alerts", "warning"],
    destination: { label: "Create a budget", href: "/app/budgets/new" },
    related: ["how-budgets-work", "budget-rollover"],
    body: [
      { t: "steps", items: ["Open [Budgets](/app/budgets/new) and choose Create budget.", "Enter a monthly limit for each category you want to watch. Leave the rest blank; they are simply not budgeted.", "Set the percentage at which you want a warning. The default is 80%.", "Turn on rollover for a category if unspent money should carry into next month.", "Save."] },
      { t: "p", text: "A good start: look at last month's spending by category in [Analytics](/app/analytics), then set limits a little below it for the two or three categories you most want to change. Budgeting everything at once is harder to stick to." },
      { t: "p", text: "Warnings and over-budget amounts appear on the Budgets page and in Budget watch on your dashboard, and Finn can answer \"Am I over budget anywhere?\"." },
    ],
  },
  {
    slug: "how-budgets-work",
    title: "How budget figures are calculated",
    category: "budgets",
    summary: "Limit, spent, remaining, used and over-budget, defined precisely, with a worked example.",
    keywords: ["remaining", "spent", "over budget", "calculation", "how calculated", "percentage", "used", "left"],
    related: ["create-a-budget", "budget-rollover", "how-totals-work"],
    body: [
      {
        t: "list",
        items: [
          "Limit: the monthly amount you set, plus last month's unspent amount if rollover is on.",
          "Spent: recorded expenses in that category this month, minus refunds. A reversed transaction and its reversal cancel out.",
          "Remaining: limit minus spent. When you have spent more than the limit, the category shows how much it is over by instead.",
          "Over by: how far spent is above the limit.",
          "Used: spent as a percentage of the limit. At or above your warning percentage the category shows a warning; above 100% it shows as over.",
          "Not counted: transfers, card repayments, opening balances, bills not yet marked paid, and money put into savings goals.",
        ],
      },
      { t: "p", text: "Worked example (made-up figures): Food limit ₹8,000, warning at 80%. You record ₹5,200 at restaurants and ₹1,500 on groceries in the Food category, and get a ₹300 refund on one order. Spent = 5,200 + 1,500 − 300 = ₹6,400. Used = 6,400 ÷ 8,000 = 80%, so the warning shows. Remaining = ₹1,600." },
      { t: "note", text: "Months follow your timezone. A purchase at 12:10 am on the 1st in your timezone belongs to the new month, even if it is still the previous day elsewhere." },
    ],
  },
  {
    slug: "budget-rollover",
    title: "Rollover: carrying unspent budget forward",
    category: "budgets",
    summary: "What carries over, what does not, and a worked example over three months.",
    keywords: ["rollover", "carry over", "carry forward", "unspent", "leftover", "next month"],
    related: ["how-budgets-work", "create-a-budget"],
    body: [
      { t: "p", text: "With rollover on, what you did not spend in a category last month is added to its limit this month. Overspending is not taken off next month: each month starts fresh at no less than the limit you set." },
      { t: "list", items: ["Only last month carries forward; unspent amounts do not pile up across several months.", "A budget carries nothing in the month it is created.", "Last month's limit is taken to be the current limit, so changing a limit takes effect for the carry-over calculation straight away."] },
      { t: "p", text: "Example (made-up figures), Entertainment limit ₹2,000 with rollover: September you spend ₹1,200, so October's limit is 2,000 + 800 = ₹2,800. In October you spend ₹3,000 (over by ₹200). November's limit is back to ₹2,000: nothing unspent to carry, and the overspend is not deducted." },
    ],
  },

  // ───────────── Planning ─────────────
  {
    slug: "savings-goals",
    title: "Savings goals",
    category: "planning",
    summary: "Set a target, track what you put aside, see what to save each month and when you will get there.",
    keywords: ["goal", "goals", "saving", "savings", "target", "emergency fund", "deadline", "save for"],
    destination: { label: "Create a goal", href: "/app/goals/new" },
    related: ["financial-calendar", "how-totals-work"],
    body: [
      { t: "steps", items: ["Open [Savings goals](/app/goals) and choose Create goal.", "Name it, set a target and, if you like, a deadline and priority.", "Use Add to goal whenever you put money aside; use Take out if you spend some of it.", "Edit the name, target, deadline or priority at any time; what you have saved is kept."] },
      {
        t: "list",
        items: [
          "Goal amounts are a tracker only. They do not move money or change any account balance, and they never count as spending.",
          "With a deadline, the monthly figure is what you need to set aside each month, rounded up, to reach the target in time.",
          "The estimated finish date uses your contributions over the last 90 days. It changes as your pace changes.",
        ],
      },
      { t: "p", text: "Example (made-up figures): a ₹60,000 emergency fund with ₹15,000 saved and a deadline 9 months away needs (60,000 − 15,000) ÷ 9 = ₹5,000 a month. If you have added ₹9,000 over the last 90 days (about ₹3,000 a month), the estimated finish is 15 months away, later than your deadline, and the goal shows that." },
    ],
  },
  {
    slug: "bills-and-subscriptions",
    title: "Bills and subscriptions",
    category: "planning",
    summary: "Track what falls due, record what you paid and when, and see what your subscriptions cost each month and year.",
    keywords: ["bill", "bills", "rent", "subscription", "subscriptions", "netflix", "renewal", "recurring", "due date", "reminder", "paid", "overdue", "cancel subscription"],
    destination: { label: "Add a bill", href: "/app/bills/new" },
    related: ["financial-calendar", "expected-income", "forecast-explained"],
    body: [
      { t: "steps", items: ["Open [Bills](/app/bills) or [Subscriptions](/app/subscriptions). On an empty list, pick a starter such as Rent or Netflix to fill in the form, or add your own.", "Set the amount, how often it repeats, the first due date, the account it is paid from and a category.", "Choose Mark paid, enter the payment date and actual amount, then choose Record payment. FinTrack posts the expense and marks that due date as paid."] },
      {
        t: "list",
        items: [
          "Each due date can be marked paid once, so a payment cannot be recorded twice.",
          "If you scheduled 1,200 for electricity and paid 1,150 on the 4th, record 1,150 and the 4th. The next scheduled bill still uses 1,200.",
          "A monthly item due on the 31st falls on the last day of shorter months.",
          "Overdue: the due date has passed without being marked paid. Due soon: within your reminder days.",
          "FinTrack emails you a reminder on your reminder day and again on the due day, until the payment is marked paid. Turn these off in [Settings, Notifications](/app/settings/notifications).",
          "Everything due in the next 30 days, and anything overdue, appears under Coming up on your dashboard and on the [calendar](/app/calendar).",
          "Subscriptions show their total cost per month and per year; weekly and yearly items are converted to a monthly average.",
          "Bills not yet paid are included in the forecast on their due dates.",
        ],
      },
      { t: "note", text: "FinTrack cannot cancel a subscription with the provider. Cancel it with them, then choose Mark cancelled here." },
    ],
  },
  {
    slug: "expected-income",
    title: "Expected income",
    category: "planning",
    summary: "Plan around salary and other income you expect, without counting it before it arrives.",
    keywords: ["income", "salary", "expected", "received", "paycheck", "freelance", "pay day", "salary not received"],
    destination: { label: "Add expected income", href: "/app/income/new" },
    related: ["bills-and-subscriptions", "how-totals-work", "forecast-explained"],
    body: [
      { t: "steps", items: ["Open [Income](/app/income). On an empty list, pick Salary, Freelance work, Allowance or Interest to fill in the form, or add your own.", "Set the amount, how often it arrives, the first date and the account it goes into.", "When it arrives, choose Mark received. It is then recorded as income in that account."] },
      { t: "list", items: ["Until you mark it received, expected income changes no balance and is not in your income total. The dashboard counts only money that has actually arrived.", "The forecast does include expected income on its dates, so you can see whether you will make it to pay day.", "If income arrives late, it shows as overdue rather than being counted; the forecast assumes it arrives tomorrow.", "If the amount differs (a bonus, or deductions), edit it before marking it received."] },
    ],
  },
  {
    slug: "financial-calendar",
    title: "Reading the calendar",
    category: "planning",
    summary: "Everything with a date in one view, with what is done and what is only planned.",
    keywords: ["calendar", "upcoming", "due", "schedule", "when", "deadline", "what is coming"],
    destination: { label: "Open the calendar", href: "/app/calendar" },
    related: ["bills-and-subscriptions", "savings-goals", "debt-payoff"],
    body: [
      { t: "p", text: "The [calendar](/app/calendar) shows a month at a time. Each day shows what you recorded, with spending by category, and any bills, subscriptions, expected income, goal deadlines or debt payment days due then. Choose a day to see its transactions and calendar items below the grid. Use Previous and Next to move between months." },
      { t: "list", items: ["Done: marked paid or received, so it is in your records.", "Scheduled: planned and not yet happened, or overdue.", "Estimate from your terms: a debt payment day worked out from the due day you entered for that loan or card."] },
      { t: "list", items: ["The month opens on today. Choose a day to see what you recorded then and what is due.", "An overdue item stays on its original due date until you mark it paid, so it is easy to spot.", "Weeks start on Monday, or on Sunday when the country in your profile is the United States."] },
    ],
  },
  {
    slug: "debt-payoff",
    title: "Loans, cards and the payoff planner",
    category: "planning",
    summary: "Enter interest rates and minimums, then compare the avalanche and snowball ways of becoming debt-free.",
    keywords: ["debt", "loan", "emi", "credit card", "interest", "payoff", "avalanche", "snowball", "pay off", "owe", "minimum payment", "pay off my loan faster"],
    destination: { label: "Open Loans and debt", href: "/app/debt" },
    related: ["transfers-and-card-repayments", "add-an-account"],
    body: [
      { t: "steps", items: ["Add a Credit card or Loan account and enter the amount you owe.", "Open [Loans and debt](/app/debt) and enter each one's yearly interest rate, minimum payment and due day.", "Enter how much you can pay in total each month to compare the plans."] },
      {
        t: "list",
        items: [
          "Avalanche: after every minimum is paid, extra money goes to the highest interest rate first. It usually costs the least interest.",
          "Snowball: extra money goes to the smallest balance first. Accounts close sooner, which many people find keeps them going.",
          "Both show how long until you are debt-free and the total interest you would pay.",
          "Record repayments as transfers from your bank to the card or loan. They reduce what you owe and are not counted as spending.",
        ],
      },
      { t: "p", text: "Example (made-up figures): a card with ₹40,000 at 42% a year and a personal loan with ₹1,50,000 at 14%. With ₹15,000 a month in total, avalanche sends the extra to the card first because each rupee there saves three times the interest." },
      { t: "note", text: "The plan is a projection from the numbers you entered, not a figure from your lender. It ignores fees, penalties and rate changes." },
    ],
  },

  // ───────────── Numbers ─────────────
  {
    slug: "how-totals-work",
    title: "How the dashboard figures are worked out",
    category: "numbers",
    summary: "Net worth, money you hold, income and spending, defined exactly, with what is and is not counted.",
    keywords: ["net worth", "income", "spending", "dashboard", "total", "money you hold", "calculation", "why", "number"],
    destination: { label: "Open the dashboard", href: "/app" },
    related: ["transfers-and-card-repayments", "balances-explained", "how-budgets-work"],
    body: [
      {
        t: "list",
        items: [
          "Money you hold: the total of your Savings, Current, Cash and Wallet accounts.",
          "Net worth: money you hold minus what you owe on credit cards and other liabilities.",
          "Income this month: income actually recorded as received this month, in your timezone. Expected income is not counted until you mark it received.",
          "Spending this month: expenses minus refunds this month. Transfers, card repayments, opening balances, goal contributions and unpaid bills are never counted.",
        ],
      },
      { t: "p", text: "Worked example (made-up figures): bank ₹61,750 and cash ₹2,000 make money you hold ₹63,750. A credit card with ₹12,000 owed makes net worth ₹51,750. This month: salary ₹65,000 received; rent ₹15,000, groceries ₹6,000 and a ₹300 refund, so spending is ₹20,700. The ₹12,000 you paid towards the card is a transfer and not in spending." },
      { t: "note", text: "Every figure can be traced: open Analytics or Transactions for the same period and you will find exactly the transactions behind it." },
    ],
  },
  {
    slug: "analytics-explained",
    title: "How analytics are calculated",
    category: "numbers",
    summary: "Income, spending, categories, merchants, period comparisons and the six-month trend.",
    keywords: ["analytics", "report", "reports", "chart", "trend", "category breakdown", "merchant", "compare", "last month", "year", "custom dates", "percentage"],
    destination: { label: "Open Analytics", href: "/app/analytics" },
    related: ["how-totals-work", "find-spending"],
    body: [
      {
        t: "list",
        items: [
          "Pick a period at the top, or enter your own dates. Months follow your timezone.",
          "Income is money recorded as received. Spending is expenses minus refunds; a reversed purchase counts as nothing.",
          "Transfers, card repayments and opening balances are never counted.",
          "The change figure compares with the period of the same length just before it: 1–15 November is compared with 17–31 October.",
          "Choose a category to see the transactions behind that number. Percentages are rounded so they add up to exactly 100.",
          "Merchant totals need a merchant on the transaction. Refunds and reversals reduce the merchant they relate to.",
        ],
      },
      { t: "p", text: "Every chart has a table version for screen readers and for checking numbers, and you can download the period as CSV from the bottom of the page." },
    ],
  },
  {
    slug: "forecast-explained",
    title: "How the forecast works",
    category: "numbers",
    summary: "An estimate of your cash over the next 30 to 90 days: what goes in, what it assumes, and how to read confidence.",
    keywords: ["forecast", "projection", "predict", "future", "will i run out", "end of month", "cash flow", "what if", "scenario", "estimate", "afford"],
    destination: { label: "Open the forecast", href: "/app/forecast" },
    related: ["how-totals-work", "bills-and-subscriptions", "expected-income"],
    body: [
      { t: "p", text: "The [forecast](/app/forecast) starts from the cash you hold today and moves forward one day at a time. It is an estimate, labelled as one, and it changes whenever your records change." },
      { t: "note", text: "Forecasting and what-if scenarios are part of FinTrack One. On FinTrack Free the page explains this and offers the free trial; nothing else in the app changes." },
      {
        t: "list",
        items: [
          "Actual: your cash today, from Savings, Current, Cash and Wallet accounts.",
          "Scheduled: bills, subscriptions, expected income and debt minimums on their dates. Unpaid items already past their date are assumed to happen tomorrow.",
          "Everyday spending: continues at your recent daily average, with recurring bills taken out of that average so they are not counted twice.",
          "Confidence: low with under two weeks of history, higher with two months or more.",
        ],
      },
      { t: "p", text: "Example (made-up figures): ₹40,000 in cash today, everyday spending averaging ₹900 a day, rent of ₹15,000 on the 1st and salary of ₹65,000 on the 30th. Over 20 days before rent, everyday spending takes about ₹18,000, so cash on the 1st is about ₹22,000 before rent and ₹7,000 after, until salary arrives." },
      { t: "p", text: "Use What if to try spending a percentage less or more, or a one-off amount on a date (\"₹25,000 laptop on the 15th\"). Clear returns to your records as they are." },
      { t: "note", text: "The forecast does not know about irregular spending, price changes, or income that arrives late or not at all." },
    ],
  },

  // ───────────── Account and security ─────────────
  {
    slug: "plans-and-billing",
    title: "Plans, the free trial and paying now",
    category: "security",
    summary: `FinTrack Free and FinTrack One, how to start with a ${TRIAL_DAYS}-day trial or pay straight away, and how to cancel.`,
    keywords: ["plan", "pricing", "upgrade", "trial", "subscription fee", "cancel plan", "fintrack one", "refund", "invoice", "pay now"],
    destination: { label: "Plan and billing", href: "/app/billing" },
    related: ["finn-allowance", "account-security", "contact-support"],
    body: [
      { t: "p", text: `FinTrack Free has no time limit. FinTrack One adds forecasting and what-if scenarios, ${ONE.questionsPerWindow} Finn messages every ${ONE.windowHours} hours (up to ${ONE.questionsPerDay} a day) and charts in Finn's answers. Everything else, including analytics, exports and imports, is in Free.` },
      { t: "steps", items: ["Open [Plan and billing](/app/billing) and choose Choose a plan.", "Pick how you pay: in India by UPI or card in rupees, or elsewhere by card or PayPal in US dollars.", "Pick monthly or yearly. Yearly shows what it works out to per month.", `If you have never subscribed, choose to start with a ${TRIAL_DAYS}-day free trial (nothing charged today) or start now and pay today.`, "Complete payment on the provider's own checkout. Your plan switches on as soon as our servers confirm it."] },
      { t: "list", items: ["Cancel any time in Plan and billing. During a trial you are never charged; after a charge you keep access until the period ends.", "Every payment has an invoice you can print or save as a PDF.", "Full terms: [Pricing and billing](/legal/billing) and the [Refund policy](/legal/refunds)."] },
    ],
  },
  {
    slug: "reset-your-password",
    title: "Reset a forgotten password",
    category: "security",
    summary: "Request a link, choose a new password, and what to do if the link has expired.",
    keywords: ["password", "forgot", "reset", "recover", "locked out", "link expired", "can't log in", "login"],
    destination: { label: "Reset your password", href: "/forgot-password" },
    related: ["account-security"],
    body: [
      { t: "steps", items: ["Open [Reset your password](/forgot-password) and enter your email.", "Open the link we send. It works once and expires after an hour.", "Choose a new password of at least 10 characters.", "Other devices are signed out when you save."] },
      { t: "p", text: "For privacy we show the same message whether or not an account exists for that address. If the link says it has expired or was already used, request a new one. If you signed up with Google, sign in with Google instead; there may be no password to reset." },
      { t: "list", items: ["No email? Check your spam folder, and make sure the address is exactly the one you signed up with.", "Each link works once. If you request several, use the newest one.", "Still stuck? [Contact support](/contact) with the email address you signed up with. Never send your password."] },
    ],
  },
  {
    slug: "account-security",
    title: "Keeping your account and data secure",
    category: "security",
    summary: "Passwords, sessions, shared spaces, downloading your data and deleting your account.",
    keywords: ["security", "privacy", "safe", "session", "log out", "logout", "who can see", "data", "delete account", "download data"],
    destination: { label: "Data and privacy", href: "/app/settings/privacy" },
    related: ["reset-your-password", "finn-and-your-data"],
    body: [
      {
        t: "list",
        items: [
          "Use a password you do not use anywhere else; the sign-up form shows how strong it is. Or sign in with Google.",
          "Log out from the menu at the top right, especially on shared devices.",
          "Your data is protected by access rules in the database itself (row-level security), not only by the screens you see. Another user cannot read your records even by crafting a request.",
          "In a shared space, members see what their role allows; your personal accounts in your own space stay private. Manage members in [Members](/app/members).",
          "Card numbers, UPI PINs and bank logins never reach FinTrack.",
        ],
      },
      { t: "p", text: "Download everything you have recorded as JSON, or transactions as CSV, from [Data and privacy](/app/settings/privacy), on any plan. The same page deletes your account and data permanently; it tells you exactly what will be deleted first. More: [Security and privacy](/security)." },
    ],
  },
  {
    slug: "light-and-dark-theme",
    title: "Switch between light and dark theme",
    category: "security",
    summary: "Choose light, dark, or follow your device, on any page.",
    keywords: ["dark mode", "dark theme", "light theme", "appearance", "theme", "night"],
    body: [
      { t: "p", text: "Use the three buttons at the top of any page: light, match device, or dark. Match device follows your phone or computer's setting and switches automatically when it does." },
      { t: "p", text: "When you are signed in, your choice is saved to your account, so it follows you to other devices. Signed out, it is remembered on this device only." },
      { t: "list", items: ["New accounts start on Match device, so FinTrack looks the way the rest of your phone or computer does until you choose otherwise.", "Light and Dark stay as you set them, whatever your device does.", "The same buttons work on the public pages before you sign in, and on the app pages after."] },
      { t: "note", text: "If the theme looks wrong after you change your device setting, reload the page once. If it still does not follow your device, choose Light or Dark instead of Match device." },
    ],
  },
  {
    slug: "contact-support",
    title: "Contact support",
    category: "security",
    summary: "Send a message, get a reference number straight away, and what to include for a fast answer.",
    keywords: ["contact", "support", "help", "problem", "bug", "report", "email us", "ticket"],
    destination: { label: "Contact support", href: "/contact" },
    related: ["account-security", "plans-and-billing"],
    body: [
      { t: "p", text: "Use the [contact form](/contact). Pick a topic, describe what happened and what you expected, and you get a reference number straight away. Signed-in users can attach a screenshot." },
      { t: "list", items: ["For a wrong number: say which page, which figure, and what you expected it to be.", "For a payment: the date, the amount and the invoice number from Plan and billing.", "For an import problem: the bank, and the reason shown next to the rows that could not be read."] },
      { t: "note", text: "Never include your password, a statement password or a full card number in a message." },
    ],
  },
];

export const bySlug = (slug: string) => ARTICLES.find((a) => a.slug === slug);

/** Places in the app a search can send people to. Only routes that exist. */
export interface Destination {
  label: string;
  href: string;
  description: string;
  keywords: string[];
}

export const DESTINATIONS: Destination[] = [
  { label: "Dashboard", href: "/app", description: "Net worth, this month's income and spending, budget watch.", keywords: ["dashboard", "overview", "net worth", "home", "summary"] },
  { label: "Finn", href: "/app/assistant", description: "Record spending by typing, and ask about your money.", keywords: ["finn", "assistant", "ai", "chat", "ask"] },
  { label: "Transactions", href: "/app/transactions", description: "Search, filter and reverse recorded transactions.", keywords: ["transactions", "history", "search", "find", "spending", "expenses", "reverse"] },
  { label: "Add transaction", href: "/app/transactions/new", description: "Record an expense, income or transfer.", keywords: ["add", "record", "new transaction", "expense", "income", "transfer"] },
  { label: "Accounts", href: "/app/accounts", description: "Balances for money you hold and money you owe.", keywords: ["accounts", "balance", "bank", "wallet", "card", "cash"] },
  { label: "Add account", href: "/app/accounts/new", description: "Create an account with its starting balance.", keywords: ["add account", "new account", "opening balance"] },
  { label: "Budgets", href: "/app/budgets", description: "Monthly limits, what is left, and warnings.", keywords: ["budget", "budgets", "limit", "remaining", "over budget"] },
  { label: "Create budget", href: "/app/budgets/new", description: "Set monthly limits per category.", keywords: ["create budget", "new budget", "set limit"] },
  { label: "Savings goals", href: "/app/goals", description: "Targets, progress and what to set aside each month.", keywords: ["goal", "goals", "saving", "savings", "target"] },
  { label: "Bills", href: "/app/bills", description: "What falls due, and mark it paid.", keywords: ["bills", "bill", "rent", "due", "overdue"] },
  { label: "Subscriptions", href: "/app/subscriptions", description: "Recurring services and what they cost.", keywords: ["subscription", "subscriptions", "renewal", "streaming"] },
  { label: "Income", href: "/app/income", description: "Expected income and marking it received.", keywords: ["income", "salary", "expected income", "paycheck"] },
  { label: "Calendar", href: "/app/calendar", description: "Everything with a date, in one place.", keywords: ["calendar", "upcoming", "schedule", "deadline"] },
  { label: "Loans and debt", href: "/app/debt", description: "Interest rates, minimum payments and the payoff planner.", keywords: ["debt", "loan", "loans", "interest", "payoff", "emi"] },
  { label: "Import and export", href: "/app/import", description: "Import a CSV or PDF statement (including locked PDFs), or download your data.", keywords: ["import", "export", "csv", "pdf", "statement", "upload", "download", "backup"] },
  { label: "Analytics", href: "/app/analytics", description: "Income, spending, categories and trends.", keywords: ["analytics", "report", "reports", "chart", "trend", "breakdown", "insights"] },
  { label: "Forecast", href: "/app/forecast", description: "Estimated cash balance for the next 30 to 90 days, with what-if scenarios.", keywords: ["forecast", "projection", "future", "predict", "scenario", "what if", "run out"] },
  { label: "Plan and billing", href: "/app/billing", description: "Your plan, trial, payments and invoices.", keywords: ["plan", "billing", "upgrade", "invoice", "subscription fee"] },
  { label: "Contact support", href: "/contact", description: "Send us a message and get a reference number.", keywords: ["contact", "support", "help me", "report"] },
];
