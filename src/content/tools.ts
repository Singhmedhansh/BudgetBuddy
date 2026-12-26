import type { Block } from "@/content/help/articles";

/**
 * Free money calculators. Every figure a calculator shows comes from src/domain/calculators.ts, and the text here
 * explains exactly that maths. Worked examples use made-up figures and say so. Tax rules name the year they are for.
 */
export type ToolKind = "budget" | "sip" | "emi" | "goal" | "emergency" | "student" | "salary";

export interface Tool {
  slug: string;
  kind: ToolKind;
  /** Short name for lists and links. */
  name: string;
  /** Page title for search results (the site name is added after it). */
  title: string;
  h1: string;
  description: string;
  intro: string;
  how: Block[];
  faqs: { q: string; a: string }[];
  /** Guides that go deeper on the same subject. */
  guides: string[];
}

export const TOOLS: Tool[] = [
  {
    slug: "budget-calculator",
    kind: "budget",
    name: "50/30/20 budget calculator",
    title: "Free 50/30/20 Budget Calculator (2026): Split Your Income",
    h1: "50/30/20 budget calculator",
    description: "Split your monthly take-home pay into needs, wants and savings with the 50/30/20 rule, or set your own. In 12 currencies, free, no sign-up.",
    intro: "Type your monthly take-home pay to see how much the 50/30/20 rule gives to needs, wants and savings. Change the percentages if your rent takes more than half.",
    how: [
      { t: "p", text: "The rule splits what reaches your bank account each month, after tax and PF, into three parts: 50% for needs, 30% for wants and 20% for savings. Savings always get whatever the other two leave, so the three parts add back to your pay exactly." },
      { t: "list", items: ["Needs: rent, groceries, electricity and water, phone, travel to work or college, insurance and the minimum on any loan.", "Wants: eating out, ordering in, shopping, trips, OTT and other subscriptions.", "Savings: an emergency fund first, then SIPs, a recurring deposit or paying a loan off early."] },
      { t: "note", text: "Worked example with made-up figures: a take-home pay of ₹40,000 gives ₹20,000 for needs, ₹12,000 for wants and ₹8,000 for savings. If rent alone is ₹15,000, a 60/20/20 split (₹24,000, ₹8,000, ₹8,000) keeps the savings the same and takes the difference from wants." },
      { t: "p", text: "A split only helps if you can see what you actually spend. [Track your spending](/expense-tracker) for a month first, then set [category limits](/budget-planner) that match the split you chose." },
    ],
    faqs: [
      { q: "Does the 50/30/20 rule work on an Indian salary?", a: "It works as a starting point. In big cities rent often pushes needs above 50%, so many people use 60/20/20 or 70/10/20 and keep the savings share fixed. The calculator lets you change the split." },
      { q: "Should I use my CTC or my in-hand salary?", a: "Use the in-hand amount that reaches your account each month. CTC includes employer PF and other parts you never receive as cash. The [in-hand salary calculator](/tools/in-hand-salary-calculator) estimates it from your CTC." },
      { q: "Are EMIs a need or a want?", a: "The minimum payment on a loan is a need, because missing it costs you. Paying extra to close it early counts as savings." },
    ],
    guides: ["50-30-20-rule-india", "how-to-make-a-monthly-budget", "how-to-track-expenses"],
  },
  {
    slug: "student-budget-calculator",
    kind: "student",
    name: "Student budget calculator",
    title: "Free Student Budget Calculator for College Life (2026)",
    h1: "Student budget calculator",
    description: "Plan a month on a student allowance or stipend: rent or hostel, mess, travel and going out. See what is left and how much you can spend each day.",
    intro: "Put in the money you get each month and what you expect to spend. The calculator shows what is left, what you can spend per day, and which costs take the biggest share.",
    how: [
      { t: "p", text: "Spending is the total of the lines you fill in. What is left is money in minus spending, and the daily figure divides that by 30 and rounds down, so it never tells you to spend more than you have." },
      { t: "p", text: "Each line also shows its share of your money in. Rent and food are usually the largest. If one line is far bigger than you expected, that is the one to look at first." },
      { t: "note", text: "Worked example with made-up figures: ₹15,000 a month, with ₹6,000 for a PG room, ₹4,000 for food, ₹1,000 for travel, ₹400 for the phone, ₹500 for college costs and ₹1,500 for going out, leaves ₹1,600, about ₹53 a day." },
      { t: "p", text: "Planned numbers drift once the term starts. Recording each spend as it happens, by typing something like \"150 chai, 200 auto\" in [FinTrack](/expense-tracker), shows the real figures by the second week." },
    ],
    faqs: [
      { q: "How much does a student need per month in India?", a: "It depends mostly on the city and on whether you live at home, in a hostel or in a PG. Put in your own rent and food costs rather than relying on an average." },
      { q: "What if my allowance arrives at the start of the month?", a: "Set aside rent and mess fees the day it arrives, then divide the rest by the days left. The per-day figure here does that for a 30-day month." },
      { q: "Should students save at all?", a: "Even a small amount kept aside helps with surprise costs like a broken phone or a trip home. The [emergency fund calculator](/tools/emergency-fund-calculator) shows how long it takes to build." },
    ],
    guides: ["student-budget-guide", "hostel-and-pg-budget", "split-expenses-with-flatmates"],
  },
  {
    slug: "in-hand-salary-calculator",
    kind: "salary",
    name: "In-hand salary calculator",
    title: "In-Hand Salary Calculator from CTC (FY 2026-27, New Regime)",
    h1: "In-hand salary calculator",
    description: "Estimate your monthly take-home pay from your CTC under the new tax regime for FY 2026-27, including PF, professional tax and the ₹12 lakh rebate.",
    intro: "Enter your annual CTC to estimate what reaches your bank account each month. It uses the new tax regime, which is the default for salaried people.",
    how: [
      { t: "p", text: "The estimate takes these steps, in this order:" },
      {
        t: "steps",
        items: [
          "Employer PF (12% of basic pay, or ₹1,800 a month if your employer uses the ₹15,000 wage ceiling) is part of your CTC but never paid to you, so it comes off first. That gives your gross salary.",
          "Your own PF, the same amount again, is deducted from your gross salary every month.",
          "The ₹75,000 standard deduction comes off your gross salary to give taxable income.",
          "Tax is worked out on the new regime slabs for FY 2026-27: nothing up to ₹4 lakh, then 5%, 10%, 15%, 20%, 25% and 30% in steps of ₹4 lakh, with 30% above ₹24 lakh.",
          "If taxable income is ₹12 lakh or less, the section 87A rebate brings the tax to nil. Just above ₹12 lakh, the tax is capped at the amount by which you cross ₹12 lakh (marginal relief).",
          "4% health and education cess is added to the tax, and professional tax comes off last.",
        ],
      },
      { t: "note", text: "Worked example with made-up figures: a CTC of ₹12,00,000 with basic pay at 50% has ₹72,000 of employer PF, so the gross salary is ₹11,28,000. Taxable income after the standard deduction is ₹10,53,000, which is under ₹12 lakh, so income tax is nil. Taking off ₹72,000 of your own PF and ₹2,500 of professional tax leaves about ₹87,800 a month." },
      { t: "p", text: "This is an estimate. It leaves out bonuses, gratuity, NPS contributions by your employer, any surcharge above ₹50 lakh and the old regime's deductions. Your payslip is the final word." },
      { t: "p", text: "For a common CTC, the [in-hand salary table](/salary) has the full breakdown for every CTC from 3 to 50 LPA." },
    ],
    faqs: [
      { q: "Why is my in-hand pay lower than CTC divided by 12?", a: "CTC includes your employer's PF contribution, which goes to your PF account rather than your bank. Your own PF, income tax and professional tax are then deducted from what is left." },
      { q: "Is income up to ₹12 lakh tax-free in FY 2026-27?", a: "Under the new regime, the section 87A rebate brings tax to nil when taxable income is ₹12 lakh or less. With the ₹75,000 standard deduction, a salary of up to ₹12.75 lakh can have no income tax." },
      { q: "Does this calculator cover the old tax regime?", a: "No. The old regime depends on deductions such as 80C, HRA and home loan interest that differ for everyone, so this estimate uses the new regime only." },
    ],
    guides: ["ctc-vs-in-hand-salary", "first-salary-money-plan", "50-30-20-rule-india"],
  },
  {
    slug: "sip-calculator",
    kind: "sip",
    name: "SIP calculator",
    title: "SIP Calculator (2026): Free Mutual Fund SIP Return Estimate",
    h1: "SIP calculator",
    description: "See what a monthly SIP could grow to at an expected rate of return, and how much of the total is your own money versus estimated gains.",
    intro: "Enter how much you invest each month, the yearly return you want to assume and for how many years. The result is an estimate, not a forecast of what a fund will do.",
    how: [
      { t: "p", text: "A SIP puts the same amount into a fund every month. The calculator treats each instalment as growing at the monthly equivalent of your yearly return until the end, with payments at the start of each month, as most SIP calculators do." },
      { t: "p", text: "The formula is: value = monthly amount × [((1 + r)^n − 1) ÷ r] × (1 + r), where r is the yearly return divided by 12 and n is the number of months." },
      { t: "note", text: "Worked example with made-up figures: ₹5,000 a month for 10 years is ₹6,00,000 of your own money. At an assumed 12% a year the estimate is about ₹11.6 lakh. At 8% it is about ₹9.2 lakh, which shows how much the assumption matters." },
      { t: "p", text: "Real returns change from year to year and can be negative. Before you start a SIP, keep an [emergency fund](/tools/emergency-fund-calculator) so you never have to sell in a bad month." },
    ],
    faqs: [
      { q: "What return should I assume?", a: "There is no right number. Try a few rates to see a range, and read each fund's own documents for its past performance, which does not guarantee future returns." },
      { q: "Does the estimate include tax or fund charges?", a: "No. Expense ratios, exit loads and capital gains tax all reduce what you actually keep." },
      { q: "Is it better to start early with a small SIP?", a: "Time in the market is what compounding works on, so the same monthly amount started earlier gives a larger estimate. Try it by changing the years." },
    ],
    guides: ["sip-basics", "first-salary-money-plan"],
  },
  {
    slug: "emi-calculator",
    kind: "emi",
    name: "EMI calculator",
    title: "Free EMI Calculator (2026): Monthly Payment and Interest",
    h1: "EMI calculator",
    description: "Work out the monthly payment (EMI) on any loan, the total interest and the total you repay, with the reducing-balance formula banks use.",
    intro: "Enter the loan amount, the yearly interest rate and the tenure in months. The calculator shows the EMI, the interest over the whole loan and the total you pay back.",
    how: [
      { t: "p", text: "Most banks, in India and elsewhere, quote loans on a reducing balance: each month's interest is charged on what you still owe. The EMI stays the same, but early EMIs are mostly interest and later ones mostly repay the loan." },
      { t: "p", text: "The formula is: EMI = P × r × (1 + r)^n ÷ ((1 + r)^n − 1), where P is the loan amount, r is the yearly rate divided by 12 and by 100, and n is the number of months." },
      { t: "note", text: "Worked example with made-up figures: ₹5,00,000 at 10% a year for 36 months is an EMI of ₹16,134. Over three years you repay about ₹5,80,800, so about ₹80,800 is interest." },
      { t: "p", text: "Processing fees, insurance bundled with the loan and GST on fees are not in the EMI. Ask the lender for the full cost before you sign. Once the loan starts, FinTrack can [track what you owe](/help/debt-payoff) and treats each EMI as a repayment, not spending." },
    ],
    faqs: [
      { q: "Is a longer tenure better?", a: "A longer tenure lowers the EMI but raises the total interest. Compare both figures here before choosing." },
      { q: "What is a flat interest rate?", a: "Some lenders charge interest on the full original amount for the whole loan. That costs much more than the same rate on a reducing balance, so check which one you are being quoted." },
      { q: "Does prepaying a loan help?", a: "Paying extra reduces what you owe, so less interest is charged after that. Check whether your lender charges a prepayment fee first." },
    ],
    guides: ["credit-card-bill-basics", "how-to-make-a-monthly-budget", "first-salary-money-plan"],
  },
  {
    slug: "savings-goal-calculator",
    kind: "goal",
    name: "Savings goal calculator",
    title: "Free Savings Goal Calculator: How Much to Save a Month",
    h1: "Savings goal calculator",
    description: "Find out how much to save each month to reach a goal by a date, for a phone, a trip, a laptop or a deposit, with or without interest.",
    intro: "Enter what the goal costs, what you have already saved and how many months you have. The calculator shows the monthly amount, rounded up so you don't fall short.",
    how: [
      { t: "p", text: "Without interest the monthly amount is simply what is left to save divided by the months. With interest, each deposit earns the monthly rate until the goal date, so you need a little less each month." },
      { t: "note", text: "Worked example with made-up figures: a ₹1,00,000 laptop in 12 months, with ₹40,000 already saved, needs ₹5,000 a month without interest." },
      { t: "p", text: "Saving is easier when the goal is visible. In FinTrack you can create a [savings goal](/help/savings-goals) and watch the progress bar fill as you add to it." },
    ],
    faqs: [
      { q: "Where should I keep money for a short goal?", a: "For goals under a year or two, a savings account, a recurring deposit or a fixed deposit keeps the amount steady. Market-linked funds can fall just before you need the money." },
      { q: "What if I can't afford the monthly amount?", a: "Move the date out by a few months, or lower the goal. Both show up instantly in the calculator." },
    ],
    guides: ["sinking-funds", "how-to-make-a-monthly-budget", "emergency-fund-india"],
  },
  {
    slug: "emergency-fund-calculator",
    kind: "emergency",
    name: "Emergency fund calculator",
    title: "Emergency Fund Calculator (2026): How Much Should You Save?",
    h1: "Emergency fund calculator",
    description: "Work out how big your emergency fund should be from your essential monthly costs, and how many months it takes to build at your saving rate.",
    intro: "Enter what your essentials cost each month and how many months you want to cover. The calculator shows your target, the gap and how long it takes to close.",
    how: [
      { t: "p", text: "The target is your essential monthly spending multiplied by the months of cover. Months to reach it is the gap divided by what you can add each month, rounded up." },
      { t: "note", text: "Worked example with made-up figures: essentials of ₹25,000 a month and 6 months of cover is a target of ₹1,50,000. With ₹30,000 already saved and ₹8,000 added each month, it takes 15 months." },
      { t: "p", text: "Count only what you must pay even in a bad month: rent, food, bills, EMIs and insurance. [Tracking your spending](/expense-tracker) for a month or two gives you the real figure." },
    ],
    faqs: [
      { q: "How many months should an emergency fund cover?", a: "Three to six months of essentials is a common rule. Choose more if your income is irregular, if others depend on you, or if your job would be slow to replace." },
      { q: "Where should I keep it?", a: "Somewhere you can reach within a day or two and that does not fall in value, such as a savings account, a sweep-in fixed deposit or a liquid fund." },
      { q: "Should I invest before I have one?", a: "Most people build the fund first, so a surprise bill never forces them to sell investments or borrow at a high rate." },
    ],
    guides: ["emergency-fund-india", "save-money-on-a-low-salary", "first-salary-money-plan"],
  },
];

export const toolBySlug = (slug: string) => TOOLS.find((t) => t.slug === slug);
