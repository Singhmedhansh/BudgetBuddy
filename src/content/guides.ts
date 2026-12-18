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
    related: ["50-30-20-rule-india", "track-upi-spending", "student-budget-guide"],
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
    related: ["hostel-and-pg-budget", "split-expenses-with-flatmates", "track-upi-spending"],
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
    related: ["how-to-make-a-monthly-budget", "read-a-bank-statement"],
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
    related: ["track-upi-spending", "how-to-make-a-monthly-budget"],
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
    related: ["first-salary-money-plan", "sip-basics"],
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
    related: ["50-30-20-rule-india", "emergency-fund-india", "sip-basics"],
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
];

export const guideBySlug = (slug: string) => GUIDES.find((g) => g.slug === slug);
