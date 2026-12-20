import type { Metadata } from "next";
import { ArrowRight, BellRing, BookOpen, Check, Calculator, CalendarClock, Camera, FileText, Globe2, LineChart, LockKeyhole, MessageSquareText, MessageCircleQuestion, PiggyBank, ReceiptText, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { AssistantMark } from "@/components/app/AssistantMark";
import { FinnDemo } from "@/components/demo/FinnDemo";
import { ProductShowcase } from "@/components/demo/ProductShowcase";
import { LedgerPreview } from "@/components/landing/LedgerPreview";
import { MONTHLY_INR, MONTHLY_USD, PlanCard, YEARLY_INR, YEARLY_USD } from "@/components/landing/PlanCard";
import { SiteFooter, SiteHeader } from "@/components/landing/SiteChrome";
import { BackToTop } from "@/components/motion/BackToTop";
import { Reveal } from "@/components/motion/Reveal";
import { JsonLd } from "@/components/seo/JsonLd";
import { BRAND } from "@/config/brand";
import { staticPageMetadata } from "@/config/seo";
import { homeStructuredData } from "@/config/structured-data";
import { AI_ALLOWANCE, AUTH_CHARGE_INR, PLANS, TRIAL_DAYS } from "@/config/plans";
import { billingEnabled } from "@/server/payments/config";

const FINN = BRAND.assistantName;
const FREE_AI = AI_ALLOWANCE.free;
const ONE_AI = AI_ALLOWANCE.pro;
/** BILLING_ENABLED=false launches with FinTrack Free only. This page is built ahead of time, so changing the setting needs a redeploy. */
const BILLING_ON = billingEnabled();

/** What Finn does, in the order people meet it. Only "Photo of a bill" is not built yet, and it says so. */
const FINN_DOES: { Icon: typeof MessageCircleQuestion; title: string; body: string; note?: string; soon?: boolean }[] = [
  { Icon: MessageSquareText, title: `Just tell ${FINN}`, body: `Type "400 on food" or "200 auto, 150 chai yesterday" and it is recorded in the right category and account. Say it into the mic if that is quicker.`, note: "Never counts against your allowance" },
  { Icon: MessageCircleQuestion, title: "Ask anything about your money", body: "Where did my money go this month? Can I afford a ₹7,000 monitor? How long until my trip fund is full? Answers come from your own records, and every figure is checked." },
  { Icon: Calculator, title: "Plan with real numbers", body: `EMIs, SIPs, savings plans and what-ifs on your spending are worked out exactly, then ${FINN} explains them in plain words.` },
  { Icon: BookOpen, title: "Learn money as you go", body: "What is a SIP? How does a credit score work? Old or new tax regime? Clear answers for your country, without jargon." },
  { Icon: FileText, title: "Ask about a document", body: `Attach a PDF or CSV to ask ${FINN} about its contents. To add transactions to your spending history, use Statement Import and confirm the rows there.` },
  { Icon: Camera, title: "Photo of a bill", body: `Snap a receipt or a UPI screenshot and ${FINN} fills in the entry for you to check.`, soon: true },
];

const FINN_TRUST = [
  `Every amount ${FINN} tells you about your money is checked against your records before you see it. If it cannot be checked, it is not shown.`,
  `${FINN} asks before it changes anything, and every entry it adds can be undone.`,
  `${FINN} never moves money, pays bills or connects to your bank.`,
  `${FINN} gives general guidance and education. It is not a licensed investment adviser (in India, not SEBI-registered) and never tells you to buy or sell a specific stock, fund or policy.`,
];

const HERO_POINTS = ["No card to start free", "No bank login", "Review before saving"];

type Say = { text: string; kind: "log" | "ask"; Icon: typeof MessageCircleQuestion };
/** Examples only: quick records (filled) and questions (outlined). All of these work today. */
const SAY_ROW_ONE: Say[] = [
  { text: "400 on food", kind: "log", Icon: ReceiptText },
  { text: "Where did my money go this month?", kind: "ask", Icon: MessageCircleQuestion },
  { text: "Rent 15k paid", kind: "log", Icon: ReceiptText },
  { text: "Can I afford a ₹7,000 monitor?", kind: "ask", Icon: MessageCircleQuestion },
  { text: "200 auto, 150 chai yesterday", kind: "log", Icon: ReceiptText },
  { text: "EMI on a ₹5 lakh loan at 10% for 3 years", kind: "ask", Icon: Calculator },
  { text: "Swiggy 340", kind: "log", Icon: ReceiptText },
  { text: "How long until my trip fund is full?", kind: "ask", Icon: PiggyBank },
];
const SAY_ROW_TWO: Say[] = [
  { text: "What is a SIP?", kind: "ask", Icon: BookOpen },
  { text: "Salary 65,000 received", kind: "log", Icon: ReceiptText },
  { text: "Which subscriptions renew this week?", kind: "ask", Icon: CalendarClock },
  { text: "Petrol 1,200 on card", kind: "log", Icon: ReceiptText },
  { text: "Old or new tax regime for me?", kind: "ask", Icon: BookOpen },
  { text: "Am I over my food budget?", kind: "ask", Icon: LineChart },
  { text: "Groceries 2,350 last Sunday", kind: "log", Icon: ReceiptText },
  { text: "Save ₹1 lakh by March: how much a month?", kind: "ask", Icon: Calculator },
];

const FEATURES: { Icon: typeof ReceiptText; title: string; body: string; link?: { href: string; label: string } }[] = [
  { Icon: ReceiptText, title: "Track", body: "See spending across cash, bank accounts and cards. Import a CSV or PDF bank statement, including password-protected PDFs, and review the rows before saving." },
  { Icon: PiggyBank, title: "Plan", body: "Set budgets and savings goals, keep bills and subscriptions in one calendar, and see what you have left to spend." },
  { Icon: MessageCircleQuestion, title: `Ask ${FINN}`, body: "Find out where your money went, check how much is left in a budget, or work out how much to save each month for a goal." },
  { Icon: BellRing, title: "Bill reminders by email", body: "Get an email a few days before each bill or subscription is due, and again on the day, until you mark it paid. You choose how far ahead, or turn it off." },
  { Icon: Globe2, title: "Works where you live", body: "Set up in any of 38 currencies and 58 time zones. FinTrack suggests your country and currency from your browser, and Finn uses your country's terms." },
  { Icon: Calculator, title: "Free calculators", body: "Budget, loan, savings goal and emergency fund calculators in 12 currencies, with no sign-up. Share your numbers by link or download your budget as a spreadsheet.", link: { href: "/tools", label: "Try the calculators" } },
];

const STEPS = [
  { title: "Add an account", body: "Choose cash, a bank account, a wallet or a card and enter its current balance." },
  { title: "Record your first expense", body: `Tell ${FINN} "Spent ₹240 on lunch", then review the entry and confirm it.` },
  { title: "See where your money goes", body: `Open the spending breakdown or ask ${FINN} "How much did I spend on food this month?"` },
];

const AUDIENCES = [
  { who: "Students", body: "Stretch an allowance or stipend across food, transport and college costs, and save towards something specific.", example: "Allowance, rent share, a laptop fund" },
  { who: "Working professionals", body: "Follow salary, rent, EMIs, cards and subscriptions through the month, and build an emergency fund.", example: "Salary, EMIs, an emergency fund" },
  { who: "Couples and families", body: "Share household bills and goals, see who contributed, and keep personal spending personal.", example: "Groceries, school fees, a holiday pot" },
];

const FAQ = [
  { q: `What can ${BRAND.assistantName} do?`, a: `${BRAND.assistantName} records money from plain words ("400 on food"), answers questions about your own spending, bills, budgets and goals, works out EMIs, SIPs and savings plans, explains money topics for your country, and reads a statement you attach. It asks before changing anything.` },
  { q: `How much can I use ${BRAND.assistantName} for free?`, a: `On FinTrack Free, ${FREE_AI.questionsPerWindow} messages in any ${FREE_AI.windowHours} hours (up to ${FREE_AI.questionsPerDay} a day). Recording what you spent, like "400 on food", never counts.${BILLING_ON ? ` FinTrack One gives ${ONE_AI.questionsPerWindow} messages every ${ONE_AI.windowHours} hours.` : ""}` },
  { q: `Is ${BRAND.assistantName} financial advice?`, a: `${BRAND.assistantName} gives general guidance and education: budgeting, saving, debt, goals and how products work. It is not a licensed investment adviser (in India, not SEBI-registered), does not recommend specific stocks, funds or policies, and does not predict markets. For tax filing or big decisions, it suggests a qualified professional.` },
  { q: "Does FinTrack work outside India?", a: "Yes. Choose your country, currency and time zone when you set up. FinTrack offers 38 currencies, and Finn uses your country's terms. Bank statement import is tuned for Indian banks, but a CSV with date, description and amount columns from any bank works." },
  { q: "Will FinTrack remind me about bills?", a: "Yes. It emails you a few days before each bill or subscription is due (3 days by default, set on each item) and again on the due day, until you mark it paid. Turn reminders off in Settings, Notifications." },
  { q: "Does FinTrack connect to my bank?", a: "Not today. You add transactions yourself or import a statement file. Any bank connection in future will use a regulated provider and ask for your consent first." },
  { q: "Can FinTrack move money or pay bills?", a: "No. It records and explains your finances. It never makes payments or transfers for you." },
  { q: "Is the free plan enough to start?", a: "Yes. Transactions, accounts, budgets, goals, CSV and PDF statement import and the core dashboard are free. You can always export or delete your data." },
  { q: `How does the ${TRIAL_DAYS}-day free trial work?`, a: `FinTrack One is free for ${TRIAL_DAYS} days. You add a payment method (card, UPI or PayPal) so it can continue, and nothing is charged today. When the ${TRIAL_DAYS} days end you are charged automatically for the plan you chose, monthly (${MONTHLY_USD}, or ${MONTHLY_INR} in India) or yearly (${YEARLY_USD}, or ${YEARLY_INR} in India). A promo code can give a longer trial. Cancel any time before then in Settings, Plan and billing, and you are not charged. In India, Razorpay takes a ₹${AUTH_CHARGE_INR} authorisation when you start the trial, to set up your card or UPI autopay, and refunds it automatically. PayPal takes none.` },
  { q: "Who can see my data?", a: "You, and the people you add to a shared space with the role you choose. Personal accounts stay private even inside a shared space." },
  { q: `Does ${BRAND.assistantName} make up numbers?`, a: "Amounts it quotes about your money come from calculations on your recorded data, and each one is checked before you see it. It asks before it changes anything." },
].filter((f) => BILLING_ON || !f.q.includes("free trial"));

const SECURITY = [
  "Each person's data is protected by database-level access rules, not just by the interface.",
  "Card details never reach FinTrack. Payments go through the payment provider's own checkout.",
  "Export your data or delete your account whenever you like, on any plan.",
  `${BRAND.assistantName} only works from your own recorded data and asks before it changes anything.`,
];

const h2 = "font-display text-3xl leading-[1.1] sm:text-4xl";


export const metadata: Metadata = staticPageMetadata("home");

export default function Home() {
  return (
    <>
      <JsonLd data={homeStructuredData()} />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:p-3 focus:text-fg">Skip to content</a>
      <SiteHeader />
      <main id="main" tabIndex={-1} className="flex-1">
        {/* Hero */}
        <section className="relative -mt-16 overflow-hidden pt-16">
          <div aria-hidden className="ledger-grid absolute inset-0 -z-10" />
          <div aria-hidden className="absolute -right-40 -top-40 -z-10 h-[34rem] w-[34rem] rounded-full bg-primary/15 blur-3xl" />
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-5 pb-14 pt-14 lg:grid-cols-[1.05fr_1fr] lg:pb-16 lg:pt-20">
            <div>
              <h1 className="font-display anim-rise max-w-[19ch] text-[2.6rem] leading-[1.04] sm:text-6xl">Track your spending. Ask {FINN} where your money went.</h1>
              <p className="anim-rise mt-6 max-w-[46ch] text-lg leading-relaxed text-muted" style={{ animationDelay: "90ms" }}>
                FinTrack is a personal expense tracker and budgeting app. Tell {FINN} what you spent, review the entry, and get answers based on your own records.
              </p>
              <div className="anim-rise mt-8 flex flex-wrap items-center gap-3" style={{ animationDelay: "180ms" }}>
                <Link href="/signup" className="group inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3.5 text-sm font-semibold text-primary-fg shadow-card transition-all hover:-translate-y-0.5 hover:bg-primary-hover hover:shadow-float">
                  Start free
                  <ArrowRight size={16} aria-hidden className="transition-transform group-hover:translate-x-0.5" />
                </Link>
                <a href="#finn-demo" className="rounded-full border border-line-strong bg-surface/70 px-6 py-3.5 text-sm font-semibold backdrop-blur transition-colors hover:border-primary">
                  Try the demo
                </a>
              </div>
              <ul className="anim-rise mt-7 flex flex-wrap gap-x-5 gap-y-2 text-sm font-medium" style={{ animationDelay: "260ms" }}>
                {HERO_POINTS.map((p) => (
                  <li key={p} className="flex items-center gap-2">
                    <span aria-hidden className="grid h-5 w-5 place-items-center rounded-full bg-sage text-primary">
                      <Check size={12} strokeWidth={3} />
                    </span>
                    {p}
                  </li>
                ))}
              </ul>
              <p className="anim-rise mt-5 max-w-[52ch] text-sm leading-relaxed text-muted" style={{ animationDelay: "320ms" }}>
                {BRAND.tagline}
              </p>
            </div>
            <FinnDemo />
          </div>

        </section>

        {/* How it works: a real sequence, so it is numbered */}
        <section id="how-it-works" className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
          <Reveal>
            <h2 className={h2}>How it works</h2>
          </Reveal>
          <ol className="mt-10 grid gap-8 md:grid-cols-3">
            {STEPS.map((s, i) => (
              <Reveal as="li" key={s.title} delay={i * 80} className="relative">
                <span className="num relative grid h-8 w-8 place-items-center rounded-full bg-primary text-sm font-semibold text-primary-fg ring-8 ring-bg">{i + 1}</span>
                <h3 className="mt-5 font-semibold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{s.body}</p>
              </Reveal>
            ))}
          </ol>
        </section>

        {/* What Finn does: the main reason to be here */}
        <section id="finn" className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
          <Reveal>
            <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1 text-xs font-medium text-muted">
              <AssistantMark size={18} /> {FINN}, your money assistant
            </span>
            <h2 className={`${h2} mt-5 max-w-[20ch]`}>One conversation for all of your money</h2>
            <p className="mt-4 max-w-[56ch] leading-relaxed text-muted">
              Most money apps make you fill in forms and read charts. With FinTrack you talk to {FINN}: it keeps the books, answers in plain words and plans with you.
            </p>
          </Reveal>
          <div className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FINN_DOES.map((f, i) => (
              <Reveal key={f.title} delay={(i % 3) * 70}>
                <div className="group relative h-full rounded-xl border border-line bg-surface p-6 transition-all duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-card">
                  {f.soon ? (
                    <span className="absolute right-4 top-4 rounded-full bg-sunken px-2.5 py-0.5 text-[11px] font-medium text-muted">Coming soon</span>
                  ) : null}
                  <span className="grid h-10 w-10 place-items-center rounded-lg bg-sage text-primary transition-colors group-hover:bg-primary group-hover:text-primary-fg">
                    <f.Icon size={19} aria-hidden />
                  </span>
                  <h3 className="mt-5 font-semibold">{f.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
                  {f.note ? <p className="mt-4 border-t border-line pt-3 text-xs font-medium text-primary">{f.note}</p> : null}
                </div>
              </Reveal>
            ))}
          </div>
        </section>

          {/* Things people say to Finn: fills the width under the hero and shows the range in one glance */}
          <div className="anim-rise relative pb-6" style={{ animationDelay: "400ms" }}>
            <p className="mx-auto mb-5 flex max-w-6xl items-center gap-2 px-5 text-xs font-semibold uppercase tracking-[0.14em] text-muted">
              <AssistantMark size={16} /> Things people say to {FINN}
            </p>
            <div className="space-y-3">
              {[SAY_ROW_ONE, SAY_ROW_TWO].map((row, r) => (
                <div key={r} className="marquee-mask overflow-hidden">
                  <ul className={`marquee-track flex w-max gap-3 ${r === 1 ? "reverse" : ""}`}>
                    {[...row, ...row].map((s, i) => (
                      <li
                        key={i}
                        aria-hidden={i >= row.length || undefined}
                        className={`flex shrink-0 items-center gap-2 rounded-full border px-4 py-2 text-sm shadow-sm ${s.kind === "log" ? "border-primary/25 bg-primary text-primary-fg" : "border-line bg-surface text-fg"}`}
                      >
                        <s.Icon size={14} aria-hidden className={s.kind === "log" ? "opacity-80" : "text-primary"} />
                        {s.text}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>


        {/* Why Finn can be trusted with money */}
        <section id="finn-trust" className="border-y border-line bg-sunken py-20 sm:py-28">
          <div className="mx-auto grid max-w-6xl gap-12 px-5 lg:grid-cols-[1fr_1.2fr]">
            <Reveal>
              <h2 className={`${h2} max-w-[16ch]`}>An assistant you can trust with money</h2>
              <p className="mt-5 max-w-[44ch] leading-relaxed text-muted">
                A chatbot that guesses is fine for recipes. For money it is not. {FINN} is built so the words come from the model and the numbers come from your records.
              </p>
            </Reveal>
            <ul className="space-y-3">
              {FINN_TRUST.map((t, i) => (
                <Reveal as="li" key={t} delay={i * 70}>
                  <div className="flex gap-4 rounded-xl border border-line bg-surface p-5 text-sm leading-relaxed">
                    <ShieldCheck size={18} aria-hidden className="mt-0.5 shrink-0 text-primary" />
                    {t}
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* Product showcase on a dark ink band so glass has depth to sit on */}
        <section id="showcase" className="relative overflow-hidden bg-ink py-20 text-white sm:py-28">
          <div aria-hidden className="absolute left-1/2 top-0 h-72 w-[52rem] -translate-x-1/2 rounded-full bg-primary/30 blur-3xl" />
          <div className="relative mx-auto max-w-6xl px-5">
            <Reveal>
              <h2 className={`${h2} max-w-[18ch] text-white`}>And everything {FINN} runs on</h2>
              <p className="mt-4 max-w-[52ch] text-white/65">Behind {FINN} is a complete money app: accounts, budgets, bills, goals and analytics, all yours to open any time. These previews run on example data right here on the page. Try the buttons: nothing is saved.</p>
            </Reveal>
            <Reveal className="mt-12" delay={80}>
              <ProductShowcase />
            </Reveal>
          </div>
        </section>

        {/* Traceability: rendered from the real ledger code */}
        <section className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
          <div className="grid items-center gap-12 lg:grid-cols-[1fr_1.1fr]">
            <Reveal>
              <h2 className={`${h2} max-w-[16ch]`}>One record you can trace</h2>
              <p className="mt-5 max-w-[46ch] leading-relaxed text-muted">
                Money gets scattered: balances live in several apps, subscriptions renew quietly, and a month-end total rarely matches memory. FinTrack keeps a single ledger, so every figure on the dashboard can be followed back to the transactions behind it.
              </p>
            </Reveal>
            <Reveal delay={100}>
              <LedgerPreview />
            </Reveal>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="border-y border-line bg-sunken py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <h2 className={`${h2} max-w-[18ch]`}>What you can do with FinTrack</h2>
            </Reveal>
            <dl className="mt-12 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f, i) => (
                <Reveal key={f.title} delay={(i % 3) * 70}>
                  <div className="group h-full rounded-xl border border-line bg-surface p-6 transition-all duration-300 hover:-translate-y-1 hover:border-line-strong hover:shadow-card">
                    <span className="grid h-10 w-10 place-items-center rounded-lg bg-sage text-primary transition-colors group-hover:bg-primary group-hover:text-primary-fg">
                      <f.Icon size={19} aria-hidden />
                    </span>
                    <dt className="mt-5 font-semibold">{f.title}</dt>
                    <dd className="mt-2 text-sm leading-relaxed text-muted">
                      {f.body}
                      {f.link ? (
                        <>
                          {" "}
                          <Link href={f.link.href} className="font-medium text-primary underline underline-offset-2">
                            {f.link.label}
                          </Link>
                        </>
                      ) : null}
                    </dd>
                  </div>
                </Reveal>
              ))}
            </dl>
          </div>
        </section>

        {/* Audiences */}
        <section id="use-cases" className="border-y border-line bg-surface py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <h2 className={h2}>Built for how you live</h2>
            </Reveal>
            <div className="mt-12 grid gap-px overflow-hidden rounded-xl border border-line bg-line md:grid-cols-3">
              {AUDIENCES.map((a, i) => (
                <Reveal key={a.who} delay={i * 80} className="bg-surface">
                  <div className="h-full p-7">
                    <h3 className="font-display text-2xl">{a.who}</h3>
                    <p className="mt-3 text-sm leading-relaxed text-muted">{a.body}</p>
                    <p className="mt-5 border-t border-line pt-4 text-xs text-muted">Typical setup: {a.example}</p>
                  </div>
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* Security */}
        <section id="security" className="mx-auto max-w-6xl px-5 py-20 sm:py-28">
          <div className="grid gap-12 lg:grid-cols-[1fr_1.2fr]">
            <Reveal>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-sage text-primary">
                <ShieldCheck size={22} aria-hidden />
              </span>
              <h2 className={`${h2} mt-5 max-w-[14ch]`}>Your data stays yours</h2>
              <Link href="/security" className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
                Read how it is protected <ArrowRight size={14} aria-hidden />
              </Link>
            </Reveal>
            <ul className="space-y-3">
              {SECURITY.map((t, i) => (
                <Reveal as="li" key={t} delay={i * 70}>
                  <div className="flex gap-4 rounded-xl border border-line bg-surface p-5 text-sm leading-relaxed">
                    <LockKeyhole size={18} aria-hidden className="mt-0.5 shrink-0 text-primary" />
                    {t}
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-y border-line bg-sunken py-20 sm:py-28">
          <div className="mx-auto max-w-6xl px-5">
            <Reveal>
              <h2 className={h2}>Pricing</h2>
              <p className="mt-4 max-w-[56ch] text-muted">
                {BILLING_ON
                  ? `FinTrack Free includes the core tracker and a smaller ${FINN} question allowance. FinTrack One gives you a higher allowance and starts with a ${TRIAL_DAYS}-day trial. A payment method is required for the trial, and your selected plan renews automatically unless you cancel before it ends.`
                  : `FinTrack Free includes the core tracker and a ${FINN} question allowance. Paid plans are not available yet.`}
              </p>
            </Reveal>
            <div className={`mt-12 grid gap-6 ${BILLING_ON ? "md:grid-cols-2" : "max-w-md"}`}>
              {PLANS.filter((p) => BILLING_ON || p.id === "free").map((p, i) => (
                <Reveal key={p.id} delay={i * 90}>
                  <PlanCard plan={p} featured={i === 1} />
                </Reveal>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section id="faq" className="mx-auto max-w-3xl px-5 py-20 sm:py-28">
          <Reveal>
            <h2 className={h2}>Questions</h2>
          </Reveal>
          <div className="mt-8 divide-y divide-line border-y border-line">
            {FAQ.map((f) => (
              <details key={f.q} className="group py-1">
                <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-4 font-medium">
                  {f.q}
                  <span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full border border-line-strong text-muted transition-transform duration-200 group-open:rotate-45">+</span>
                </summary>
                <p className="anim-pop max-w-[60ch] pb-5 text-sm leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* Final CTA */}
        <section className="mx-auto max-w-6xl px-5 pb-20 sm:pb-28">
          <Reveal>
            <div className="relative overflow-hidden rounded-3xl bg-ink px-6 py-16 text-center text-white sm:px-12 sm:py-20">
              <div aria-hidden className="absolute left-1/2 top-0 h-64 w-[40rem] -translate-x-1/2 rounded-full bg-primary/35 blur-3xl" />
              <h2 className="font-display relative mx-auto max-w-[18ch] text-4xl leading-[1.05] sm:text-5xl">{BRAND.tagline}</h2>
              <p className="relative mx-auto mt-4 max-w-[44ch] text-white/65">Add one account, tell {FINN} what you spent today, and ask your first question. It takes a minute.</p>
              <Link href="/signup" className="relative mt-8 inline-flex items-center gap-2 rounded-full bg-white px-7 py-3.5 text-sm font-semibold text-ink transition-all hover:-translate-y-0.5 hover:shadow-float">
                Start free with {FINN} <ArrowRight size={16} aria-hidden />
              </Link>
            </div>
          </Reveal>
        </section>
      </main>
      <SiteFooter />
      <BackToTop />
    </>
  );
}
