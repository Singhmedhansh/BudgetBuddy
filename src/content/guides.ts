import type { Block } from "@/content/help/articles";

/**
 * Money guides for students and young earners in India. Written to be useful on their own, whether or not the reader
 * uses FinTrack. Rules of thumb are called rules of thumb, tax figures name their year, and worked examples use
 * made-up figures and say so. No statistics without a source on the page, and no claims about other products.
 */
export interface Guide {
  slug: string;
  title: string;
  /** Title for search results, when it differs from the heading. */
  seoTitle?: string;
  description: string;
  /** ISO date first published and last reviewed. */
  published: string;
  updated: string;
  sections: { heading: string; body: Block[] }[];
  /** Calculators that go with the guide. */
  tools: string[];
  related: string[];
}

const D = "2026-12-18";

export const GUIDES: Guide[] = [
  {
    slug: "how-to-make-a-monthly-budget",
    title: "How to make a monthly budget that you'll actually keep",
    seoTitle: "How to Make a Monthly Budget: A Step-by-Step Guide",
    description: "A practical way to build a monthly budget in India: find your real income, track a month of spending, set category limits and review them each month.",
    published: D,
    updated: D,
    sections: [
      {
        heading: "Start with the money that actually arrives",
        body: [
          { t: "p", text: "A budget is a plan for money you already have, so begin with what lands in your bank account each month: salary after tax and PF, stipend, allowance, freelance income. If it changes month to month, use the lowest of the last three months." },
          { t: "p", text: "If you only know your CTC, the [in-hand salary calculator](/tools/in-hand-salary-calculator) gives a fair estimate." },
        ],
      },
      {
        heading: "Track one month before you set any limits",
        body: [
          { t: "p", text: "Most budgets fail because the limits are guesses. Spend one normal month recording every payment, including small UPI payments, cash and card spends. At the end you will know what food, travel and shopping really cost you." },
          { t: "list", items: ["Record each spend the same day, while you remember it.", "Download your bank statement at month end to catch anything you missed.", "Keep transfers between your own accounts and credit card bill payments out of spending, or you will count the same money twice."] },
          { t: "p", text: "In FinTrack you can [import a CSV or PDF statement](/bank-statement-import) and review each row, and it keeps [transfers and card repayments](/help/transfers-and-card-repayments) out of your spending totals." },
        ],
      },
      {
        heading: "Choose a split, then set category limits",
        body: [
          { t: "p", text: "A simple rule gives you a shape to aim for. The best known is [50/30/20](/guides/50-30-20-rule-india): half for needs, 30% for wants and 20% for savings. If rent is high where you live, 60/20/20 is a common change." },
          { t: "steps", items: ["Pay yourself first: move your savings amount out on the day income arrives.", "Fix the bills that don't change: rent, EMIs, phone, insurance.", "Give each flexible category a monthly limit based on your tracked month, cut by 10% where you want to spend less.", "Leave a small buffer for things you didn't plan."] },
          { t: "p", text: "The [budget calculator](/tools/budget-calculator) does the arithmetic, and FinTrack's [budget planner](/budget-planner) warns you before a category goes over." },
        ],
      },
      {
        heading: "Review it once a month",
        body: [
          { t: "p", text: "At the end of each month, compare each category with its limit. Raise a limit you broke every week, and lower one you never got close to. A budget that changes with your life is one you will keep." },
          { t: "note", text: "Worked example with made-up figures: you set ₹6,000 for food but spent ₹7,800, mostly on deliveries. You can raise the limit to ₹7,000 and cap deliveries at two a week, rather than pretend next month will be different." },
        ],
      },
    ],
    tools: ["budget-calculator", "in-hand-salary-calculator"],
    related: ["50-30-20-rule-india", "track-upi-spending", "student-budget-guide", "how-to-track-expenses"],
  },
  {
    slug: "50-30-20-rule-india",
    title: "The 50/30/20 rule, explained for an Indian salary",
    seoTitle: "50/30/20 Rule in India: How to Use It on Your Salary",
    description: "What the 50/30/20 budgeting rule means, what counts as a need or a want in India, and how to adjust it when rent takes more than half your pay.",
    published: D,
    updated: D,
    sections: [
      {
        heading: "What the rule says",
        body: [
          { t: "p", text: "The 50/30/20 rule is a rule of thumb for dividing take-home pay: 50% for needs, 30% for wants and 20% for savings and paying off debt. It is popular because it is easy to remember and leaves room for enjoying your money." },
          { t: "note", text: "Worked example with made-up figures: on ₹50,000 a month in hand, that is ₹25,000 for needs, ₹15,000 for wants and ₹10,000 for savings." },
        ],
      },
      {
        heading: "Needs, wants and savings in practice",
        body: [
          { t: "list", items: ["Needs: rent or your share of it, groceries, electricity, water, gas, phone and internet, travel to work, health insurance, school or college fees, and the minimum payment on loans.", "Wants: eating out and food delivery, shopping, trips, gym and hobbies, OTT subscriptions, upgrades you could do without.", "Savings: an emergency fund, SIPs, PPF or EPF top-ups, a recurring deposit, and paying more than the minimum on a loan."] },
          { t: "p", text: "Some things sit in between. A basic phone plan is a need and the premium plan is partly a want. Put the basic cost in needs and the rest in wants." },
        ],
      },
      {
        heading: "When 50% isn't enough for needs",
        body: [
          { t: "p", text: "In cities with high rent, or early in a career, needs can easily take 60% or more. That is normal. Change the split rather than give up on it: 60/20/20 keeps the savings share and trims wants. If even that is not possible, start with 10% savings and raise it each time your pay goes up." },
          { t: "p", text: "Try your own numbers in the [budget calculator](/tools/budget-calculator), which lets you change all three shares." },
        ],
      },
      {
        heading: "Making it stick",
        body: [
          { t: "list", items: ["Automate the savings part with a standing instruction or SIP on payday.", "Track spending so you know which bucket each payment belongs to.", "Check the split once a month, not every day."] },
        ],
      },
    ],
    tools: ["budget-calculator", "in-hand-salary-calculator"],
    related: ["how-to-make-a-monthly-budget", "first-salary-money-plan"],
  },
  {
    slug: "student-budget-guide",
    title: "A student budget that survives the whole semester",
    seoTitle: "Student Budget Guide for College Students in India",
    description: "How college students in India can plan an allowance or stipend: fixed costs first, a daily spending figure, and what to do when money runs short.",
    published: D,
    updated: D,
    sections: [
      {
        heading: "Know your money in and your fixed costs",
        body: [
          { t: "p", text: "Write down everything that comes in each month: allowance from home, scholarship, stipend, part-time or freelance pay. Then list costs you can't avoid: hostel or PG rent, mess fees, phone recharge, travel pass, and college charges you know are coming." },
          { t: "p", text: "Pay or set aside the fixed costs the day money arrives. What remains is what you really have to live on." },
        ],
      },
      {
        heading: "Turn the rest into a daily number",
        body: [
          { t: "p", text: "A monthly figure is hard to feel. Divide what is left by the days until your next allowance and you get a daily amount that is easy to check against: if today's chai, snacks and auto came to less, you are fine." },
          { t: "p", text: "The [student budget calculator](/tools/student-budget-calculator) works this out for you, and shows which costs take the biggest share." },
        ],
      },
      {
        heading: "Small spends add up the fastest",
        body: [
          { t: "p", text: "For most students the leak is not one big purchase but many small UPI payments: snacks, deliveries, cabs, small online orders. Recording each one for a few weeks is usually enough to show where it goes." },
          { t: "list", items: ["Eat at the mess or cook with flatmates on most days and keep deliveries for weekends.", "Check student discounts and passes for metro or bus travel in your city.", "Buy used textbooks, or share them with classmates.", "Cancel subscriptions you share or no longer use."] },
        ],
      },
      {
        heading: "When the money runs out before the month does",
        body: [
          { t: "p", text: "It happens. Look at what you spent in the last two weeks to see what pushed you over, cut that category first, and tell whoever sends your allowance early rather than borrowing from apps at high interest." },
          { t: "p", text: "Even ₹500 a month kept aside builds a small cushion for the next surprise. See [how to build an emergency fund](/guides/emergency-fund-india)." },
        ],
      },
    ],
    tools: ["student-budget-calculator", "emergency-fund-calculator"],
    related: ["hostel-and-pg-budget", "split-expenses-with-flatmates", "track-upi-spending", "save-money-on-a-low-salary"],
  },
  {
    slug: "hostel-and-pg-budget",
    title: "Budgeting for a hostel or PG: what to plan for",
    seoTitle: "Hostel and PG Budget: Monthly Costs to Plan For",
    description: "The costs students and young professionals forget when moving into a hostel or PG: deposit, food, laundry, electricity, travel and setting up a room.",
    published: D,
    updated: D,
    sections: [
      {
        heading: "Costs before you move in",
        body: [
          { t: "list", items: ["Security deposit, often one or two months of rent. Ask in writing when and how it is returned.", "First month's rent, sometimes paid in advance.", "Setting up: mattress, bucket, extension cord, lock, basic kitchen items.", "Travel to the new city with your luggage."] },
          { t: "p", text: "Ask the owner exactly what the rent includes before you agree: food, Wi-Fi, laundry, housekeeping and electricity are each sometimes included and sometimes extra." },
        ],
      },
      {
        heading: "The monthly costs",
        body: [
          { t: "list", items: ["Rent, and whether it rises after a year.", "Food: included meals, plus what you spend on the days you skip them.", "Electricity, often charged separately for rooms with an AC.", "Laundry and housekeeping, if not included.", "Phone recharge and data.", "Daily travel to college or work."] },
          { t: "note", text: "Worked example with made-up figures: rent ₹9,000 with two meals, plus ₹2,000 for lunches outside, ₹600 for electricity, ₹400 for laundry, ₹300 for the phone and ₹1,200 for travel comes to ₹13,500 a month." },
        ],
      },
      {
        heading: "Compare options on the full monthly cost",
        body: [
          { t: "p", text: "A cheaper room that is far away can cost more once you add daily travel. Add up every monthly cost for each place you are considering, including travel, before you compare rents." },
          { t: "p", text: "Put your figures into the [student budget calculator](/tools/student-budget-calculator) to see what is left each month." },
        ],
      },
    ],
    tools: ["student-budget-calculator"],
    related: ["student-budget-guide", "split-expenses-with-flatmates"],
  },
  {
    slug: "track-upi-spending",
    title: "How to keep track of your UPI spending",
    seoTitle: "How to Track UPI Spending (Without Losing Track)",
    description: "UPI makes paying easy and tracking hard. Practical ways to see where your UPI money goes: payment app history, bank statements, and recording as you go.",
    published: D,
    updated: D,
    sections: [
      {
        heading: "Why UPI spending is easy to lose track of",
        body: [
          { t: "p", text: "A UPI payment takes seconds and leaves no change in your pocket to remind you. Small amounts to shops, auto drivers and food apps add up quickly, and if you use more than one UPI app, no single app shows the whole picture." },
        ],
      },
      {
        heading: "Three ways to see where it goes",
        body: [
          { t: "steps", items: ["Look at your bank statement, not your UPI app. Every UPI payment from an account shows up on that account's statement, whichever app you paid with.", "Download the statement monthly as a CSV or PDF, and group the payments by category: food, travel, shopping, bills.", "Record each payment as you make it for a few weeks. It takes a few seconds and builds the habit of noticing."] },
          { t: "p", text: "FinTrack can [import a bank statement](/bank-statement-import), including password-protected PDFs, and shows every row for you to check before saving. You can also type spends in plain words to [record them as you go](/expense-tracker)." },
        ],
      },
      {
        heading: "Keep it accurate",
        body: [
          { t: "list", items: ["Payments to yourself, such as moving money to a savings account, are transfers, not spending.", "Paying a credit card bill by UPI is a repayment, not new spending: the spending happened when you used the card.", "Money a friend paid you back reduces what you spent, so record it against the original spend."] },
          { t: "p", text: "Read more on [how FinTrack keeps transfers and repayments out of spending](/help/how-totals-work)." },
        ],
      },
    ],
    tools: ["budget-calculator", "student-budget-calculator"],
    related: ["how-to-make-a-monthly-budget", "read-a-bank-statement", "cut-forgotten-subscriptions", "how-to-track-expenses"],
  },
  {
    slug: "read-a-bank-statement",
    title: "How to read your bank statement",
    seoTitle: "How to Read a Bank Statement in India",
    description: "What the columns on an Indian bank statement mean, how to spot UPI, NEFT, IMPS and card entries, and what to check each month.",
    published: D,
    updated: D,
    sections: [
      {
        heading: "The columns",
        body: [
          { t: "list", items: ["Date: when the transaction was posted. A value date, if shown, is when it took effect for interest.", "Narration or description: who was paid or who paid you, and how.", "Reference or cheque number: useful when you need to raise a query.", "Withdrawal or debit: money out.", "Deposit or credit: money in.", "Balance: what was in the account after that line."] },
        ],
      },
      {
        heading: "Reading the narration",
        body: [
          { t: "p", text: "The narration usually starts with how the money moved. The exact format varies by bank, but common prefixes are UPI for UPI payments, NEFT, IMPS and RTGS for bank transfers, POS for card payments in shops, ATM for cash withdrawals and ACH or NACH for automatic debits such as EMIs and SIPs." },
          { t: "p", text: "After the prefix you usually see a reference number and the name or UPI ID of the other side. That name is how you tell a grocery payment from a transfer to a friend." },
        ],
      },
      {
        heading: "What to check each month",
        body: [
          { t: "list", items: ["Charges you don't recognise. Report them to your bank straight away.", "Automatic debits for subscriptions you no longer use.", "Bank charges such as minimum-balance or SMS fees.", "Interest credited, which you may need for your tax return."] },
          { t: "p", text: "Most banks let you download the statement from net banking as a PDF or CSV. In FinTrack you can [import it](/help/import-a-statement) and check each row before anything is saved." },
        ],
      },
    ],
    tools: ["budget-calculator"],
    related: ["track-upi-spending", "how-to-make-a-monthly-budget", "credit-card-bill-basics"],
  },
  {
    slug: "emergency-fund-india",
    title: "How to build an emergency fund",
    seoTitle: "Emergency Fund in India: How Much and Where to Keep It",
    description: "How big an emergency fund should be, what counts as an emergency, where to keep it in India, and how to build one on a modest income.",
    published: D,
    updated: D,
    sections: [
      {
        heading: "What it is for",
        body: [
          { t: "p", text: "An emergency fund is money set aside for things you can't plan: losing a job, a medical bill insurance doesn't cover, an urgent trip home, a laptop that dies before a deadline. It means a bad month doesn't turn into debt." },
          { t: "p", text: "A sale, a holiday or a new phone is not an emergency. Give those their own [savings goal](/tools/savings-goal-calculator)." },
        ],
      },
      {
        heading: "How much you need",
        body: [
          { t: "p", text: "A common rule of thumb is three to six months of essential spending: rent, food, bills, EMIs and insurance premiums. Lean towards more if your income is irregular, if family depends on you, or if a new job would take long to find." },
          { t: "note", text: "Worked example with made-up figures: essentials of ₹20,000 a month means a target of ₹60,000 for three months or ₹1,20,000 for six." },
          { t: "p", text: "The [emergency fund calculator](/tools/emergency-fund-calculator) works out your target and how long it takes to reach." },
        ],
      },
      {
        heading: "Where to keep it",
        body: [
          { t: "p", text: "The money has to be safe and reachable within a day or two. People commonly use a separate savings account, a sweep-in or regular fixed deposit that can be broken early, or a liquid mutual fund. Avoid anything that can fall in value or that locks money in for years." },
          { t: "p", text: "Keeping it in a separate account makes it less tempting to spend." },
        ],
      },
      {
        heading: "Building it on a small income",
        body: [
          { t: "list", items: ["Start with a first target of one month of essentials.", "Move a fixed amount on payday, before you spend anything.", "Add part of any bonus, gift or refund.", "Top it back up after you use it, before restarting other goals."] },
        ],
      },
    ],
    tools: ["emergency-fund-calculator", "savings-goal-calculator"],
    related: ["first-salary-money-plan", "sip-basics", "sinking-funds", "save-money-on-a-low-salary"],
  },
  {
    slug: "sip-basics",
    title: "SIP basics: how a monthly SIP works",
    seoTitle: "What Is a SIP? A Beginner's Guide to Mutual Fund SIPs",
    description: "A plain explanation of mutual fund SIPs for beginners in India: how they work, what rupee cost averaging means, the costs involved, and what to sort out first.",
    published: D,
    updated: D,
    sections: [
      {
        heading: "What a SIP is",
        body: [
          { t: "p", text: "A systematic investment plan (SIP) invests a fixed amount in a mutual fund on a set date every month, usually by automatic debit. Each instalment buys units at that day's price, called the NAV." },
          { t: "p", text: "When prices are low the same amount buys more units, and when they are high it buys fewer. Over time this is called rupee cost averaging. It does not guarantee a profit, but it removes the need to pick a good day to invest." },
        ],
      },
      {
        heading: "Before you start",
        body: [
          { t: "list", items: ["Have an [emergency fund](/guides/emergency-fund-india), so you never have to stop or sell in a bad month.", "Pay off expensive debt such as credit card dues first.", "Know your goal and how many years away it is. Equity funds suit goals several years away; short goals suit safer options.", "Complete your KYC with your PAN and Aadhaar."] },
        ],
      },
      {
        heading: "Costs and risks to understand",
        body: [
          { t: "list", items: ["Expense ratio: a yearly fee taken from the fund. Direct plans have lower fees than regular plans.", "Exit load: a charge some funds take if you sell within a set period.", "Tax on gains when you sell, which depends on the type of fund and how long you held it.", "Market risk: the value can fall, sometimes for long periods."] },
          { t: "p", text: "Read the fund's own documents before investing. This guide explains how SIPs work and is not advice on which fund to choose." },
        ],
      },
      {
        heading: "See what it could add up to",
        body: [
          { t: "p", text: "The [SIP calculator](/tools/sip-calculator) shows the estimated value of a monthly SIP at a return you choose, and how much of it is your own money." },
        ],
      },
    ],
    tools: ["sip-calculator", "emergency-fund-calculator"],
    related: ["first-salary-money-plan", "emergency-fund-india"],
  },
  {
    slug: "first-salary-money-plan",
    title: "Your first salary: a simple money plan",
    seoTitle: "First Salary Plan: What to Do With Your First Paycheck",
    description: "A step-by-step plan for your first job in India: understand your payslip, set up a budget, build an emergency fund, get insured, and start investing.",
    published: D,
    updated: D,
    sections: [
      {
        heading: "Read your payslip",
        body: [
          { t: "p", text: "Your CTC is not what you take home. Employer PF, your own PF, income tax and professional tax all come out before the money reaches your account. Check each line on your first payslip so you know your real monthly income." },
          { t: "p", text: "The [in-hand salary calculator](/tools/in-hand-salary-calculator) estimates it under the new tax regime for FY 2026-27." },
        ],
      },
      {
        heading: "A plan in order",
        body: [
          {
            t: "steps",
            items: [
              "Track a month of spending to learn what your life actually costs.",
              "Set a budget, for example with the [50/30/20 rule](/guides/50-30-20-rule-india).",
              "Build a starter emergency fund of one month of essentials, then grow it to three to six.",
              "Check that you have health insurance, through your employer or your own policy.",
              "Pay off any expensive debt such as credit card dues.",
              "Start a SIP for long-term goals once the steps above are in place.",
            ],
          },
        ],
      },
      {
        heading: "Avoid lifestyle creep",
        body: [
          { t: "p", text: "When pay rises, spending tends to rise with it. A simple guard is to save at least half of every raise before adjusting your budget for the rest." },
          { t: "p", text: "FinTrack can [plan monthly budgets](/budget-planner) and [track savings goals](/help/savings-goals) so you can see whether the plan is working." },
        ],
      },
    ],
    tools: ["in-hand-salary-calculator", "budget-calculator", "sip-calculator"],
    related: ["50-30-20-rule-india", "emergency-fund-india", "sip-basics", "ctc-vs-in-hand-salary"],
  },
  {
    slug: "split-expenses-with-flatmates",
    title: "How to split expenses with flatmates without falling out",
    seoTitle: "How to Split Expenses With Flatmates or Roommates",
    description: "Fair ways to split rent, groceries, electricity and Wi-Fi with flatmates, how to keep a record everyone trusts, and how to settle up each month.",
    published: D,
    updated: D,
    sections: [
      {
        heading: "Agree the rules on day one",
        body: [
          { t: "list", items: ["Which costs are shared: rent, electricity, Wi-Fi, cooking gas, cleaning supplies, a cook or maid.", "How each is split: equally, or by room size for rent, or by use for things like AC.", "Who pays each bill to the provider, and by what date the others pay them back.", "When you settle up: weekly or at the end of the month."] },
          { t: "p", text: "Write it down in the flat's group chat so nobody has to remember." },
        ],
      },
      {
        heading: "Keep one record",
        body: [
          { t: "p", text: "Disagreements usually come from memory, not money. Keep a single shared list of who paid what and when, and add to it as it happens. Settling up from a record is quick; settling up from memory starts arguments." },
          { t: "p", text: "In FinTrack, a shared space lets members record household spending in one place, with each person seeing what their role allows. See [account and security](/help/account-security) for how members work." },
        ],
      },
      {
        heading: "Settle up simply",
        body: [
          { t: "note", text: "Worked example with made-up figures: three flatmates share ₹3,000 of costs. A paid ₹2,100 and B paid ₹900, C paid nothing. Each owes ₹1,000, so C pays A ₹1,000 and B pays A ₹100." },
          { t: "p", text: "Record what you receive back against the original spend, so your own budget shows only your share." },
        ],
      },
    ],
    tools: ["student-budget-calculator"],
    related: ["hostel-and-pg-budget", "student-budget-guide"],
  },
  {
    slug: "how-to-track-expenses",
    title: "How to track your expenses every day without giving up",
    seoTitle: "How to Track Your Daily Expenses (and Keep Doing It)",
    description: "A simple daily expense tracking habit for India: what to record, how to catch UPI and cash spends, and a five-minute weekly check that keeps it going.",
    published: "2026-12-20",
    updated: "2026-12-20",
    sections: [
      {
        heading: "Decide what counts as an expense",
        body: [
          { t: "p", text: "Record every payment that leaves you for good: food, travel, rent, shopping, bills, gifts. Leave out money you move between your own accounts and the payment of a credit card bill, because the card spends were already counted when you made them." },
          { t: "list", items: ["Spends by UPI, card, cash and wallet all count.", "A refund reduces the spend it came from, it is not income.", "Money you lend a friend is not spending until you decide it will not come back."] },
        ],
      },
      {
        heading: "Record it the same day",
        body: [
          { t: "p", text: "The easiest moment to record a spend is right after you make it. Pick one place to keep the record and give each entry an amount, a date and a short category such as Food, Travel or Shopping. Ten categories are plenty to start with." },
          { t: "p", text: "In FinTrack you can type a spend in plain words, such as \"400 on lunch\", and Finn records it in the right category. Or use the [expense tracker](/expense-tracker) form." },
        ],
      },
      {
        heading: "Catch what you missed once a week",
        body: [
          { t: "steps", items: ["Open your bank app or download the week's statement.", "Tick off each line you already recorded.", "Add the ones you forgot, usually small UPI payments and cash.", "Look at the week's total for each category and note anything that surprised you."] },
          { t: "p", text: "A statement import does this check for you: FinTrack [imports CSV and PDF statements](/bank-statement-import), shows every row before saving it and skips rows you already have. Our guide to [tracking UPI spending](/guides/track-upi-spending) has more on small payments." },
        ],
      },
      {
        heading: "Turn the record into a budget",
        body: [
          { t: "p", text: "After one month you know what each category really costs. That is the starting point for a [monthly budget](/guides/how-to-make-a-monthly-budget) with limits you can keep. The [budget calculator](/tools/budget-calculator) helps you split your income." },
        ],
      },
    ],
    tools: ["budget-calculator"],
    related: ["track-upi-spending", "how-to-make-a-monthly-budget", "read-a-bank-statement"],
  },
  {
    slug: "ctc-vs-in-hand-salary",
    title: "CTC vs in-hand salary: what your offer letter really pays",
    seoTitle: "CTC vs In-Hand Salary in India, Explained Simply",
    description: "Why your monthly salary is less than CTC divided by 12: employer PF, gratuity, variable pay, professional tax and TDS, explained with a made-up example.",
    published: "2026-12-20",
    updated: "2026-12-20",
    sections: [
      {
        heading: "CTC is the cost to the company, not your pay",
        body: [
          { t: "p", text: "Cost to company (CTC) is everything an employer expects to spend on you in a year. Some of it never reaches your bank account each month, and some arrives only if conditions are met. Offer letters differ, so read the salary breakup attached to yours." },
          { t: "list", items: [
            "Employer's PF contribution: usually 12% of basic pay, paid into your PF account, not your salary.",
            "Gratuity: often shown in CTC, but generally paid only when you leave after five or more years of service.",
            "Variable pay or bonus: depends on performance and is often paid once or twice a year.",
            "Insurance and other benefits: paid to an insurer or used as a facility, not paid to you.",
          ] },
        ],
      },
      {
        heading: "What comes out of your gross salary",
        body: [
          { t: "p", text: "Your gross monthly salary is the fixed part you are paid each month. Before it reaches you, three deductions are common:" },
          { t: "list", items: [
            "Your own PF contribution, usually 12% of basic pay.",
            "Professional tax, charged by some states. The law caps it at ₹2,500 a year.",
            "Income tax deducted at source (TDS), spread across the year's salary.",
          ] },
        ],
      },
      {
        heading: "A worked example",
        body: [
          { t: "note", text: "Worked example with made-up figures: a CTC of ₹6,00,000 includes ₹21,600 of employer PF, ₹8,700 of gratuity and ₹30,000 of variable pay. The fixed gross is ₹5,39,700, about ₹45,000 a month. Take out ₹1,800 of employee PF and ₹200 of professional tax, and about ₹43,000 a month arrives before any TDS." },
          { t: "p", text: "Your own breakup will differ. The [in-hand salary calculator](/tools/in-hand-salary-calculator) estimates take-home pay under the new tax regime from the figures in your offer, and the [in-hand salary table](/salary) shows it for every CTC from 3 to 50 LPA." },
        ],
      },
      {
        heading: "Plan with the in-hand figure",
        body: [
          { t: "p", text: "Base your budget on what actually arrives each month, and treat variable pay as a bonus to save or invest when it comes. Our guide to your [first salary](/guides/first-salary-money-plan) has a simple plan for the first few months." },
        ],
      },
    ],
    tools: ["in-hand-salary-calculator"],
    related: ["first-salary-money-plan", "how-to-make-a-monthly-budget"],
  },
  {
    slug: "credit-card-bill-basics",
    title: "Credit card bills explained: statement date, due date and minimum due",
    seoTitle: "Credit Card Bill Basics: Due Date and Minimum Due",
    description: "How a credit card bill works in India: the statement date, the due date, why paying only the minimum due costs you, and how to stay inside the interest-free period.",
    published: "2026-12-20",
    updated: "2026-12-20",
    sections: [
      {
        heading: "The two dates on every bill",
        body: [
          { t: "list", items: [
            "Statement date: the day the bill is made. Spends after it go on next month's bill.",
            "Due date: the last day to pay this bill without a late fee, usually a couple of weeks after the statement date.",
          ] },
          { t: "p", text: "The gap from a purchase to its due date is the interest-free period. A spend just after the statement date gets the longest wait before you pay." },
        ],
      },
      {
        heading: "Total due versus minimum due",
        body: [
          { t: "p", text: "The bill shows the total amount due and a much smaller minimum amount due. Paying the minimum avoids a late fee, but on most cards the balance left over is charged interest, and new spends can lose their interest-free period until the balance is cleared. Card interest is usually far higher than other borrowing, so check the rate in your card's terms." },
          { t: "p", text: "Pay the total due every month whenever you can. If you cannot, pay as much as possible and stop new spending on the card until it is cleared." },
        ],
      },
      {
        heading: "Make it automatic",
        body: [
          { t: "steps", items: ["Set up auto-debit for the total due from your bank account, or at least for the minimum as a safety net.", "Add a reminder a few days before the due date.", "Check the bill for spends you don't recognise before you pay."] },
          { t: "p", text: "In FinTrack, add the card's payment as a bill and you get an email reminder before the due date. Record the payment itself as a [card repayment](/help/transfers-and-card-repayments), which is kept out of your spending." },
        ],
      },
      {
        heading: "If you already carry a balance",
        body: [
          { t: "p", text: "Pay off the card with the highest interest first, and compare what a personal loan at a lower rate would cost. The [EMI calculator](/tools/emi-calculator) shows the monthly payment and total interest for any rate and tenure." },
        ],
      },
    ],
    tools: ["emi-calculator"],
    related: ["read-a-bank-statement", "how-to-make-a-monthly-budget"],
  },
  {
    slug: "sinking-funds",
    title: "Sinking funds: save for yearly expenses before they arrive",
    seoTitle: "Sinking Funds: How to Save for Big Yearly Expenses",
    description: "Insurance premiums, festivals, fees and trips come every year. A sinking fund spreads them into small monthly savings so they never wreck a month's budget.",
    published: "2026-12-20",
    updated: "2026-12-20",
    sections: [
      {
        heading: "What a sinking fund is",
        body: [
          { t: "p", text: "A sinking fund is money you put aside each month for a cost you already know is coming: a yearly insurance premium, college fees, Diwali gifts, a wedding in the family, a phone upgrade, a trip home. It is different from an [emergency fund](/guides/emergency-fund-india), which is for costs you cannot predict." },
        ],
      },
      {
        heading: "How to set one up",
        body: [
          { t: "steps", items: [
            "List every cost that comes once or twice a year, with its amount and month.",
            "For each one, divide the amount by the months left until it is due.",
            "Add those monthly amounts together and move the total to a separate savings account on payday.",
            "When a cost arrives, pay it from the fund, not from that month's budget.",
          ] },
          { t: "note", text: "Worked example with made-up figures: a ₹12,000 insurance premium due in 6 months needs ₹2,000 a month, and ₹9,000 of festival spending in 9 months needs ₹1,000 a month. Saving ₹3,000 a month covers both." },
        ],
      },
      {
        heading: "Track each fund as a goal",
        body: [
          { t: "p", text: "Give each fund a name, a target and a date. The [savings goal calculator](/tools/savings-goal-calculator) works out the monthly amount, and FinTrack's savings goals show how far along each one is." },
        ],
      },
    ],
    tools: ["savings-goal-calculator"],
    related: ["emergency-fund-india", "how-to-make-a-monthly-budget"],
  },
  {
    slug: "cut-forgotten-subscriptions",
    title: "How to find and cut the subscriptions you forgot about",
    seoTitle: "How to Find and Cancel Forgotten Subscriptions",
    description: "Streaming, apps, cloud storage and memberships renew quietly. A one-hour subscription check: find every renewal, total the yearly cost, and keep only what you use.",
    published: "2026-12-20",
    updated: "2026-12-20",
    sections: [
      {
        heading: "Find every renewal",
        body: [
          { t: "list", items: [
            "Search your email for words like renewal, subscription, receipt and auto-debit.",
            "Check the subscriptions list in your phone's app store account.",
            "Check your UPI app for active autopay mandates.",
            "Read three months of card and bank statements for repeating amounts.",
          ] },
        ],
      },
      {
        heading: "Add up the yearly cost",
        body: [
          { t: "p", text: "A monthly charge looks small. Multiply it by 12 and add them all up: that yearly total is the real price of keeping everything. Sort the list from most to least expensive." },
          { t: "note", text: "Worked example with made-up figures: ₹199, ₹299, ₹149 and ₹499 a month look minor, but together they are ₹1,146 a month, or ₹13,752 a year." },
        ],
      },
      {
        heading: "Keep, pause or cancel",
        body: [
          { t: "steps", items: ["Cancel anything you have not used in the last month.", "Share a family plan where the service allows it.", "Switch to yearly billing only for what you use every week.", "Cancel with the provider itself, then cancel any autopay mandate in your UPI or bank app."] },
        ],
      },
      {
        heading: "Stop it happening again",
        body: [
          { t: "p", text: "Record each subscription you keep with its renewal date. FinTrack's subscriptions page shows the total cost per month and per year and emails you before each renewal, so a free trial does not quietly become a charge. Our [UPI spending guide](/guides/track-upi-spending) covers autopay too." },
        ],
      },
    ],
    tools: ["budget-calculator"],
    related: ["track-upi-spending", "how-to-track-expenses"],
  },
  {
    slug: "save-money-on-a-low-salary",
    title: "How to save money on a low salary in India",
    seoTitle: "How to Save Money on a Low Salary in India",
    description: "Practical ways to save on a starting salary or stipend: save first, cut the three biggest costs, avoid lifestyle creep and build a small emergency fund.",
    published: "2026-12-20",
    updated: "2026-12-20",
    sections: [
      {
        heading: "Save first, even a small amount",
        body: [
          { t: "p", text: "Saving what is left at the end of the month rarely works, because there is rarely anything left. Move a fixed amount to savings on the day your salary arrives, even ₹500 or ₹1,000, and live on the rest. Raise it each time your pay goes up." },
        ],
      },
      {
        heading: "Work on the big three costs",
        body: [
          { t: "p", text: "For most young earners, rent, food and travel take most of the money. A cheaper room, cooking most meals and a monthly transit pass save more than skipping coffee ever will." },
          { t: "list", items: ["Share a flat or PG rather than renting alone. Our [flatmates guide](/guides/split-expenses-with-flatmates) covers splitting costs fairly.", "Plan the week's meals and keep ordering in for weekends.", "Compare the monthly cost of a pass, a shared cab and your own vehicle."] },
        ],
      },
      {
        heading: "Watch for lifestyle creep",
        body: [
          { t: "p", text: "When income rises, spending tends to rise with it. Decide in advance how much of each raise goes to savings, for example half, and keep your monthly limits where they were." },
        ],
      },
      {
        heading: "Build a buffer before anything else",
        body: [
          { t: "p", text: "Aim first for one month of essential costs in an [emergency fund](/guides/emergency-fund-india), then three to six months. The [emergency fund calculator](/tools/emergency-fund-calculator) gives your target, and the [budget calculator](/tools/budget-calculator) shows how much you can save each month." },
        ],
      },
    ],
    tools: ["budget-calculator", "emergency-fund-calculator"],
    related: ["50-30-20-rule-india", "first-salary-money-plan", "emergency-fund-india"],
  },
  {
    slug: "how-much-emi-can-i-afford",
    title: "How much EMI can you afford on your salary?",
    seoTitle: "How Much EMI Can I Afford on My Salary? A Simple Rule",
    description: "A simple way to work out a safe EMI from your take-home pay, why lenders look at the 40% to 50% mark, and what to leave room for before you borrow.",
    published: "2026-12-26",
    updated: "2026-12-26",
    sections: [
      {
        heading: "Start from take-home pay, not CTC",
        body: [
          { t: "p", text: "Lenders and budgets both work from the money that actually reaches your account each month. If you only know your CTC, the [in-hand salary table](/salary) shows the monthly figure for every CTC from 3 to 50 LPA." },
        ],
      },
      {
        heading: "Keep all EMIs together under about 40%",
        body: [
          { t: "p", text: "A common rule of thumb is to keep every EMI you pay, added together, under about 40% of take-home pay. Lenders often look at a similar share when they decide how much to lend, but a figure a lender will approve is not the same as one that leaves you comfortable." },
          { t: "note", text: "Worked example with made-up figures: take-home pay of ₹80,000 a month puts the 40% mark at ₹32,000. With a ₹6,000 phone EMI already running, that leaves about ₹26,000 for a new loan." },
        ],
      },
      {
        heading: "Leave room for the rest of your life",
        body: [
          { t: "list", items: ["Rent, food, travel and bills still have to fit in what is left.", "Keep saving something every month, even with a loan running.", "Have an emergency fund first, so a surprise cost does not mean a missed EMI."] },
          { t: "p", text: "The [budget calculator](/tools/budget-calculator) shows what is left after needs and savings, and the [EMI table](/emi) shows the EMI on common personal, home, car and education loans." },
        ],
      },
      {
        heading: "Check the whole cost, not just the EMI",
        body: [
          { t: "p", text: "A longer tenure lowers the EMI but raises the total interest. Before you sign, look at what you repay in all, plus processing fees and any charge for paying early. The [EMI calculator](/tools/emi-calculator) shows the total next to the monthly figure." },
        ],
      },
    ],
    tools: ["emi-calculator", "budget-calculator"],
    related: ["home-loan-prepayment", "credit-card-bill-basics", "emergency-fund-india"],
  },
  {
    slug: "home-loan-prepayment",
    title: "Home loan prepayment: lower the EMI or the tenure?",
    seoTitle: "Home Loan Prepayment: Reduce EMI or Tenure? Worked Example",
    description: "What happens when you prepay part of a home loan, why cutting the tenure usually saves more interest than cutting the EMI, and what to check with your lender.",
    published: "2026-12-26",
    updated: "2026-12-26",
    sections: [
      {
        heading: "What a prepayment does",
        body: [
          { t: "p", text: "A prepayment is money you pay towards the loan on top of your EMIs. It goes straight to the amount you owe, so every later month charges interest on a smaller balance. The bank then lets you either keep the same EMI and finish sooner, or keep the same end date with a smaller EMI." },
        ],
      },
      {
        heading: "Cutting the tenure usually saves more",
        body: [
          { t: "note", text: "Worked example with made-up figures: a ₹30 lakh loan at 8.5% over 20 years has an EMI of about ₹26,035 and about ₹32.5 lakh of interest in all. Prepay ₹2 lakh after the first year. Keeping the EMI and cutting the tenure finishes the loan 34 months early and saves about ₹6.9 lakh of interest. Keeping the tenure and cutting the EMI brings it to about ₹24,264 a month and saves about ₹2 lakh." },
          { t: "p", text: "Lowering the EMI still helps when money is tight each month. Cutting the tenure helps most when you can keep paying the same EMI comfortably." },
        ],
      },
      {
        heading: "Before you prepay",
        body: [
          { t: "list", items: ["Keep your emergency fund intact. Money paid into a loan is hard to get back quickly.", "Ask your lender whether a prepayment charge applies to your loan, and how to choose between a lower EMI and a shorter tenure.", "Get the new repayment schedule in writing after the prepayment."] },
          { t: "p", text: "The [EMI table](/emi) shows EMIs for home loans from ₹20 lakh to ₹1 crore at several rates and tenures." },
        ],
      },
    ],
    tools: ["emi-calculator"],
    related: ["how-much-emi-can-i-afford", "emergency-fund-india", "sinking-funds"],
  },
  {
    slug: "envelope-budgeting",
    title: "Envelope budgeting: the cash-envelope method, without the cash",
    seoTitle: "Envelope Budgeting Explained: How the Envelope Method Works",
    description: "How envelope budgeting works, how to choose your envelopes, what to do when one runs empty, and how to run the method with an app instead of cash.",
    published: "2026-12-26",
    updated: "2026-12-26",
    sections: [
      {
        heading: "The idea",
        body: [
          { t: "p", text: "Envelope budgeting means splitting your money into labelled envelopes when it arrives, one for each kind of spending, and only spending from the matching envelope. When the groceries envelope is empty, grocery spending stops until next month or until you move money in from another envelope." },
        ],
      },
      {
        heading: "Setting up your envelopes",
        body: [
          { t: "steps", items: ["List your fixed costs first: rent, bills, loan payments and savings.", "Add envelopes for the things that vary: groceries, eating out, travel, shopping.", "Fill them from this month's take-home pay until every unit of money has a place.", "Record each purchase against its envelope as you go."] },
        ],
      },
      {
        heading: "When an envelope runs empty",
        body: [
          { t: "p", text: "Move money in from another envelope on purpose, and accept that the other one now has less. That one decision is the whole point of the method: it makes trade-offs visible instead of letting overspending pile up unnoticed." },
        ],
      },
      {
        heading: "Doing it with an app",
        body: [
          { t: "p", text: "In FinTrack, each budget category works like an envelope: set a monthly limit, record spending against it and get a warning before it runs out. Unspent money can carry forward to next month. The [budget calculator](/tools/budget-calculator) is a quick way to size the envelopes first." },
        ],
      },
    ],
    tools: ["budget-calculator"],
    related: ["zero-based-budgeting", "how-to-make-a-monthly-budget", "50-30-20-rule-india"],
  },
  {
    slug: "zero-based-budgeting",
    title: "Zero-based budgeting: give every rupee a job",
    seoTitle: "Zero-Based Budgeting Explained, With a Worked Example",
    description: "What zero-based budgeting means, a worked example on a monthly salary, how it differs from the 50/30/20 rule, and how to keep it going month after month.",
    published: "2026-12-26",
    updated: "2026-12-26",
    sections: [
      {
        heading: "What it means",
        body: [
          { t: "p", text: "In a zero-based budget, income minus everything you plan for comes to exactly zero. Savings and investments count as plans too, so zero does not mean spending it all. It means no money is left without a purpose." },
        ],
      },
      {
        heading: "A worked example",
        body: [
          { t: "note", text: "Worked example with made-up figures: take-home pay of ₹60,000. Rent ₹15,000, food ₹9,000, travel ₹3,000, bills and phone ₹2,500, eating out ₹4,000, shopping ₹3,000, emergency fund ₹8,000, SIP ₹10,000, trip fund ₹3,000 and a ₹2,500 buffer. Total: ₹60,000, so the budget is zero-based." },
        ],
      },
      {
        heading: "How it compares with 50/30/20",
        body: [
          { t: "p", text: "The [50/30/20 rule](/guides/50-30-20-rule-india) gives you three broad buckets and is quick to start. Zero-based budgeting asks for a line for everything, which takes longer but shows exactly where each part of your pay goes. Many people start with 50/30/20 and move to zero-based once they know their real costs." },
        ],
      },
      {
        heading: "Keeping it going",
        body: [
          { t: "list", items: ["Plan next month a few days before payday.", "Keep a small buffer line for things you forgot.", "At month end, move anything unspent to savings or next month's plan."] },
          { t: "p", text: "FinTrack's monthly budgets, savings goals and carry-forward cover each part of this. You can tell Finn what you spent in a sentence, so keeping the record takes seconds." },
        ],
      },
    ],
    tools: ["budget-calculator", "savings-goal-calculator"],
    related: ["envelope-budgeting", "how-to-make-a-monthly-budget", "sinking-funds"],
  },
  {
    slug: "switch-budget-apps",
    title: "How to move your budget to a new app without losing your history",
    seoTitle: "Switching Budget Apps: How to Move Your Data Safely",
    description: "How to switch money apps cleanly: export your old data, start from today's balances, bring in past statements and rebuild your budgets in the new app.",
    published: "2026-12-26",
    updated: "2026-12-26",
    sections: [
      {
        heading: "Export before you leave",
        body: [
          { t: "p", text: "Most money apps can export your transactions as a CSV or spreadsheet file. Do it before you cancel or before an app closes, and keep the file somewhere safe. Even if the new app cannot read it directly, it is your record." },
        ],
      },
      {
        heading: "Start from today's balances",
        body: [
          { t: "p", text: "Rather than rebuilding years of history, set each account in the new app to its balance today. From then on the new app is the record, and the old export covers the past." },
        ],
      },
      {
        heading: "Bring in recent months from your bank",
        body: [
          { t: "p", text: "Your bank's own statements are often cleaner than another app's export. FinTrack imports CSV and PDF statements, including locked PDFs, and checks the closing balance. There are guides for [HDFC Bank, ICICI Bank, SBI, Axis Bank and Kotak](/bank-statement-import)." },
        ],
      },
      {
        heading: "Rebuild budgets from real spending",
        body: [
          { t: "steps", items: ["Import two or three months of statements.", "Look at what you actually spent in each category.", "Set each monthly budget a little below that figure.", "Review after the first month and adjust."] },
          { t: "p", text: "Choosing a new app? The [budget app alternatives](/alternatives) pages compare prices and free plans from each app's own site." },
        ],
      },
    ],
    tools: ["budget-calculator"],
    related: ["read-a-bank-statement", "how-to-track-expenses", "how-to-make-a-monthly-budget"],
  },
  {
    slug: "step-up-sip",
    title: "Step-up SIP: raising your SIP each year, explained",
    seoTitle: "Step-Up SIP Explained: What a 10% Yearly Increase Does",
    description: "What a step-up SIP is, a worked example of raising a ₹5,000 SIP by 10% a year, and how to decide how much to step up. Illustration only, not investment advice.",
    published: "2026-12-26",
    updated: "2026-12-26",
    sections: [
      {
        heading: "What a step-up SIP is",
        body: [
          { t: "p", text: "A step-up SIP raises your monthly instalment by a set amount or percentage once a year, usually in line with a raise. Many funds let you set this up when you start the SIP; your fund or platform will say how." },
        ],
      },
      {
        heading: "A worked example",
        body: [
          { t: "note", text: "Worked example with made-up figures, at an assumed steady 12% a year: ₹5,000 a month for 10 years puts in ₹6 lakh and could grow to about ₹11.6 lakh. Raising the SIP by 10% each year puts in about ₹9.6 lakh over the same 10 years and could grow to about ₹16.9 lakh. Real returns go up and down and can be negative." },
          { t: "p", text: "The [SIP table](/sip) shows what flat SIPs from ₹500 to ₹50,000 a month could grow to over 10, 15 and 20 years." },
        ],
      },
      {
        heading: "How much to step up",
        body: [
          { t: "list", items: ["A share of each raise, such as half of it, keeps your lifestyle growing too.", "Make sure the higher amount still fits your monthly budget.", "Keep your emergency fund topped up first, so you never have to stop the SIP early."] },
          { t: "p", text: "This guide is for planning only and is not investment advice. FinTrack is not a licensed investment adviser (in India, not SEBI-registered). Mutual fund investments are subject to market risks." },
        ],
      },
    ],
    tools: ["sip-calculator", "budget-calculator"],
    related: ["sip-basics", "first-salary-money-plan", "emergency-fund-india"],
  },
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
