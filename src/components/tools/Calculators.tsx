"use client";

import { createContext, useContext, useEffect, useId, useState } from "react";
import {
  budgetSplit,
  CALC_CURRENCIES,
  currencyForLocale,
  currencySymbol,
  emergencyFund,
  emi,
  formatAmount,
  formatInr,
  isCalcCurrency,
  type CalcCurrency,
  inHandSalary,
  monthlyForGoal,
  NEW_REGIME,
  parseAmount,
  sip,
  studentBudget,
} from "@/domain/calculators";
import type { ToolKind } from "@/content/tools";


/** The currency every general calculator on the page shows. The salary calculator ignores it: it is rupees by law. */
const CurrencyCtx = createContext<CalcCurrency>("INR");
/** Starting values for a page that sets its own, such as a country page: field key to value. */
const DefaultsCtx = createContext<Record<string, string>>({});
const useMoney = () => {
  const c = useContext(CurrencyCtx);
  return { fmt: (n: number) => formatAmount(n, c), sym: currencySymbol(c) };
};

/**
 * A field value that also lives in the page address (?pay=40000), so a result can be shared or bookmarked and opens
 * with the same numbers. The address is read after the first render, so the server and the browser start alike.
 */
function useParam(key: string, initial: string): [string, (v: string) => void] {
  const overrides = useContext(DefaultsCtx);
  const [value, setValue] = useState(overrides[key] ?? initial);
  useEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get(key);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the address after hydration
    if (fromUrl !== null && fromUrl.length <= 24) setValue(fromUrl);
  }, [key]);
  const set = (v: string) => {
    setValue(v);
    const url = new URL(window.location.href);
    url.searchParams.set(key, v);
    window.history.replaceState(null, "", url);
  };
  return [value, set];
}

const INPUT = "mt-1.5 w-full rounded-md border border-line-strong bg-surface px-3.5 py-2.5 text-sm tabular-nums";

function Field({ label, value, onChange, hint, suffix }: { label: string; value: string; onChange: (v: string) => void; hint?: string; suffix?: string }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="text-sm font-medium">
        {label}
        {suffix ? <span className="font-normal text-muted"> ({suffix})</span> : null}
      </label>
      <input id={id} inputMode="decimal" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} className={INPUT} />
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

function Results({ rows, headline }: { headline: { label: string; value: string }; rows: { label: string; value: string }[] }) {
  return (
    <output aria-live="polite" className="block rounded-lg border border-line bg-sunken p-5">
      <span className="block text-sm text-muted">{headline.label}</span>
      <span className="mt-1 block text-3xl font-semibold tracking-tight tabular-nums">{headline.value}</span>
      <dl className="mt-4 space-y-2 text-sm">
        {rows.map((r) => (
          <div key={r.label} className="flex justify-between gap-4 border-t border-line pt-2">
            <dt className="text-muted">{r.label}</dt>
            <dd className="font-medium tabular-nums">{r.value}</dd>
          </div>
        ))}
      </dl>
    </output>
  );
}

/** A spreadsheet of the result: a CSV file that Excel, Google Sheets and Numbers open as a budget template. */
function DownloadCsv({ name, rows }: { name: string; rows: (string | number)[][] }) {
  const download = () => {
    const cell = (v: string | number) => {
      const t = String(v);
      const safe = /^[=+\-@]/.test(t) ? `'${t}` : t;
      return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    const csv = rows.map((r) => r.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${name}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <button type="button" onClick={download} className="mt-3 text-sm font-medium text-primary underline underline-offset-2">
      Download as a spreadsheet (CSV)
    </button>
  );
}

function Frame({ children, result, extra }: { children: React.ReactNode; result: React.ReactNode; extra?: React.ReactNode }) {
  return (
    <div className="grid gap-6 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2 sm:p-6">
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        {children}
      </form>
      <div>
        {result}
        {extra}
      </div>
    </div>
  );
}

function BudgetCalc() {
  const { fmt, sym } = useMoney();
  const [pay, setPay] = useParam("pay", "40000");
  const [needs, setNeeds] = useParam("needs", "50");
  const [wants, setWants] = useParam("wants", "30");
  const n = parseAmount(needs);
  const w = parseAmount(wants);
  const s = Math.max(0, 100 - n - w);
  const r = budgetSplit(parseAmount(pay), { needs: n, wants: w, savings: s });
  return (
    <Frame
      result={
        <Results
          headline={{ label: "Save or invest each month", value: fmt(r.savings) }}
          rows={[
            { label: `Needs (${n}%)`, value: fmt(r.needs) },
            { label: `Wants (${w}%)`, value: fmt(r.wants) },
            { label: `Savings (${s}%)`, value: fmt(r.savings) },
          ]}
        />
      }
      extra={
        <DownloadCsv
          name="monthly-budget"
          rows={[
            ["Category", "Share (%)", "Per month"],
            ["Needs", n, Math.round(r.needs)],
            ["Wants", w, Math.round(r.wants)],
            ["Savings", s, Math.round(r.savings)],
            ["Monthly take-home pay", 100, Math.round(parseAmount(pay))],
          ]}
        />
      }
    >
      <Field label="Monthly take-home pay" suffix={sym} value={pay} onChange={setPay} hint="What reaches your bank account after tax and other deductions." />
      <Field label="Needs" suffix="%" value={needs} onChange={setNeeds} hint="Rent, groceries, bills, travel to work, loan payments." />
      <Field label="Wants" suffix="%" value={wants} onChange={setWants} hint="Eating out, shopping, trips, subscriptions. Savings get the rest." />
    </Frame>
  );
}

function SipCalc() {
  const { fmt, sym } = useMoney();
  const [monthly, setMonthly] = useParam("monthly", "5000");
  const [rate, setRate] = useParam("rate", "12");
  const [years, setYears] = useParam("years", "10");
  const r = sip(parseAmount(monthly), parseAmount(rate), parseAmount(years));
  return (
    <Frame
      result={
        <Results
          headline={{ label: "Estimated value at the end", value: fmt(r.futureValue) }}
          rows={[
            { label: "You put in", value: fmt(r.invested) },
            { label: "Estimated gains", value: fmt(r.gains) },
          ]}
        />
      }
    >
      <Field label="Monthly SIP amount" suffix={sym} value={monthly} onChange={setMonthly} />
      <Field label="Expected yearly return" suffix="%" value={rate} onChange={setRate} hint="An assumption, not a promise. Returns go up and down." />
      <Field label="Years" value={years} onChange={setYears} />
    </Frame>
  );
}

function EmiCalc() {
  const { fmt, sym } = useMoney();
  const [amount, setAmount] = useParam("amount", "500000");
  const [rate, setRate] = useParam("rate", "10.5");
  const [months, setMonths] = useParam("months", "36");
  const r = emi(parseAmount(amount), parseAmount(rate), parseAmount(months));
  return (
    <Frame
      result={
        <Results
          headline={{ label: "Monthly EMI", value: fmt(r.emi) }}
          rows={[
            { label: "Total interest", value: fmt(r.totalInterest) },
            { label: "Total you repay", value: fmt(r.totalPaid) },
          ]}
        />
      }
    >
      <Field label="Loan amount" suffix={sym} value={amount} onChange={setAmount} />
      <Field label="Interest rate per year" suffix="%" value={rate} onChange={setRate} />
      <Field label="Tenure" suffix="months" value={months} onChange={setMonths} hint="5 years is 60 months." />
    </Frame>
  );
}

function GoalCalc() {
  const { fmt, sym } = useMoney();
  const [goal, setGoal] = useParam("goal", "100000");
  const [saved, setSaved] = useParam("saved", "10000");
  const [months, setMonths] = useParam("months", "12");
  const [rate, setRate] = useParam("rate", "0");
  const monthly = monthlyForGoal(parseAmount(goal), parseAmount(saved), parseAmount(months), parseAmount(rate));
  return (
    <Frame
      result={
        <Results
          headline={{ label: "Save each month", value: fmt(monthly) }}
          rows={[
            { label: "Still to save", value: fmt(Math.max(0, parseAmount(goal) - parseAmount(saved))) },
            { label: "Per week, roughly", value: fmt(Math.ceil((monthly * 12) / 52)) },
          ]}
        />
      }
    >
      <Field label="Goal amount" suffix={sym} value={goal} onChange={setGoal} />
      <Field label="Already saved" suffix={sym} value={saved} onChange={setSaved} />
      <Field label="Months until you need it" value={months} onChange={setMonths} />
      <Field label="Interest or return per year" suffix="%" value={rate} onChange={setRate} hint="Leave at 0 for a savings account you won't count on." />
    </Frame>
  );
}

function EmergencyCalc() {
  const { fmt, sym } = useMoney();
  const [essentials, setEssentials] = useParam("essentials", "25000");
  const [cover, setCover] = useParam("cover", "6");
  const [saved, setSaved] = useParam("saved", "30000");
  const [monthly, setMonthly] = useParam("monthly", "8000");
  const r = emergencyFund(parseAmount(essentials), parseAmount(cover), parseAmount(saved), parseAmount(monthly));
  const when = r.monthsToReach === null ? "Add a monthly amount" : r.monthsToReach === 0 ? "Already there" : `${r.monthsToReach} months`;
  return (
    <Frame
      result={
        <Results
          headline={{ label: "Emergency fund target", value: fmt(r.target) }}
          rows={[
            { label: "Still to save", value: fmt(r.gap) },
            { label: "Time to reach it", value: when },
          ]}
        />
      }
    >
      <Field label="Essential spending per month" suffix={sym} value={essentials} onChange={setEssentials} hint="Rent, food, bills, loan payments and insurance. Leave out treats." />
      <Field label="Months to cover" value={cover} onChange={setCover} hint="3 to 6 is common. More if your income is irregular." />
      <Field label="Already set aside" suffix={sym} value={saved} onChange={setSaved} />
      <Field label="You can add each month" suffix={sym} value={monthly} onChange={setMonthly} />
    </Frame>
  );
}

const STUDENT_LINES = [
  ["Rent or hostel", "6000"],
  ["Food and mess", "4000"],
  ["Travel", "1000"],
  ["Phone and internet", "400"],
  ["Books and college", "500"],
  ["Going out and shopping", "1500"],
] as const;

function StudentCalc() {
  const { fmt, sym } = useMoney();
  const [income, setIncome] = useParam("income", "15000");
  const [l0, s0] = useParam("rent", STUDENT_LINES[0][1]);
  const [l1, s1] = useParam("food", STUDENT_LINES[1][1]);
  const [l2, s2] = useParam("travel", STUDENT_LINES[2][1]);
  const [l3, s3] = useParam("phone", STUDENT_LINES[3][1]);
  const [l4, s4] = useParam("books", STUDENT_LINES[4][1]);
  const [l5, s5] = useParam("fun", STUDENT_LINES[5][1]);
  const lines = [l0, l1, l2, l3, l4, l5];
  const setters = [s0, s1, s2, s3, s4, s5];
  const r = studentBudget(
    parseAmount(income),
    STUDENT_LINES.map((l, i) => ({ label: l[0], amount: parseAmount(lines[i]) })),
  );
  const over = r.left < 0;
  return (
    <Frame
      result={
        <Results
          headline={{ label: over ? "Over budget by" : "Left at the end of the month", value: fmt(Math.abs(r.left)) }}
          rows={[
            { label: "Spending", value: fmt(r.spending) },
            { label: "Spare money per day", value: over ? fmt(0) : fmt(r.perDay) },
            ...r.lines.filter((l) => l.amount > 0).map((l) => ({ label: l.label, value: `${l.share}% of money in` })),
          ]}
        />
      }
      extra={
        <DownloadCsv
          name="student-budget"
          rows={[
            ["Item", "Per month"],
            ["Money in", Math.round(parseAmount(income))],
            ...r.lines.map((l): [string, number] => [l.label, Math.round(l.amount)]),
            ["Left at the end of the month", Math.round(r.left)],
          ]}
        />
      }
    >
      <Field label="Money in each month" suffix={sym} value={income} onChange={setIncome} hint="Allowance, stipend, part-time pay." />
      {STUDENT_LINES.map((l, i) => (
        <Field key={l[0]} label={l[0]} suffix={sym} value={lines[i]} onChange={setters[i]} />
      ))}
    </Frame>
  );
}

function SalaryCalc() {
  const [ctc, setCtc] = useParam("ctc", "12,00,000");
  const [basic, setBasic] = useParam("basic", "50");
  const [pt, setPt] = useParam("pt", "2,500");
  const [pfMode, setPfMode] = useState<"full" | "capped" | "none">("full");
  const radioId = useId();
  const r = inHandSalary({
    ctc: parseAmount(ctc),
    basicPct: parseAmount(basic),
    pf: pfMode !== "none",
    pfCapped: pfMode === "capped",
    professionalTax: parseAmount(pt),
  });
  return (
    <Frame
      result={
        <>
          <Results
            headline={{ label: "Estimated in-hand pay per month", value: formatInr(r.inHandMonthly) }}
            rows={[
              { label: "In hand per year", value: formatInr(r.inHandYearly) },
              { label: "Income tax and cess per year", value: formatInr(r.totalTax) },
              { label: "Your PF per year", value: formatInr(r.employeePf) },
              { label: "Employer PF (part of CTC)", value: formatInr(r.employerPf) },
              { label: "Professional tax per year", value: formatInr(r.professionalTax) },
              { label: "Taxable income", value: formatInr(r.taxable) },
            ]}
          />
          {r.overCap ? (
            <p className="mt-3 text-xs text-muted">Above ₹50 lakh of taxable income a surcharge applies, which this estimate leaves out.</p>
          ) : null}
        </>
      }
    >
      <Field label="Annual CTC" suffix="₹" value={ctc} onChange={setCtc} />
      <Field label="Basic pay as a share of CTC" suffix="%" value={basic} onChange={setBasic} hint="Your offer letter shows this. 40 to 50% is typical." />
      <fieldset>
        <legend className="text-sm font-medium">Provident fund</legend>
        <div className="mt-1.5 space-y-1.5 text-sm">
          {(
            [
              ["full", "12% of basic pay"],
              ["capped", "12% of ₹15,000 a month (₹1,800)"],
              ["none", "No PF"],
            ] as const
          ).map(([v, label]) => (
            <label key={v} className="flex items-center gap-2">
              <input type="radio" name={radioId} checked={pfMode === v} onChange={() => setPfMode(v)} />
              {label}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Professional tax per year" suffix="₹" value={pt} onChange={setPt} hint="Set by your state, at most ₹2,500 a year. Some states charge none." />
      <p className="text-xs text-muted">Uses the new tax regime for {NEW_REGIME.year}, with the ₹75,000 standard deduction.</p>
    </Frame>
  );
}

const CALCULATORS: Record<ToolKind, () => React.ReactNode> = {
  budget: BudgetCalc,
  sip: SipCalc,
  emi: EmiCalc,
  goal: GoalCalc,
  emergency: EmergencyCalc,
  student: StudentCalc,
  salary: SalaryCalc,
};

function CopyLink() {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(false);
    }
  };
  return (
    <button type="button" onClick={copy} className="rounded-md border border-line-strong px-3 py-1.5 text-sm font-medium">
      {copied ? "Link copied" : "Copy a link to these numbers"}
    </button>
  );
}

export function Calculator({ kind, currency: fixed, defaults }: { kind: ToolKind; currency?: CalcCurrency; defaults?: Record<string, string> }) {
  return (
    <DefaultsCtx.Provider value={defaults ?? {}}>
      <CalculatorInner kind={kind} fixed={fixed} />
    </DefaultsCtx.Provider>
  );
}

function CalculatorInner({ kind, fixed }: { kind: ToolKind; fixed?: CalcCurrency }) {
  const C = CALCULATORS[kind];
  const rupeesOnly = kind === "salary";
  const [currency, setCurrencyRaw] = useParam("c", "");
  const [guess, setGuess] = useState<CalcCurrency>(fixed ?? "INR");
  useEffect(() => {
    // A country page names its currency; elsewhere the browser's language suggests one, known only after hydration.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- see above
    if (!fixed) setGuess(currencyForLocale(navigator.language));
  }, [fixed]);
  const active: CalcCurrency = rupeesOnly ? "INR" : isCalcCurrency(currency) ? currency : guess;
  const selectId = useId();
  return (
    <CurrencyCtx.Provider value={active}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        {rupeesOnly ? (
          <p className="text-sm text-muted">Amounts in Indian rupees, because this uses Indian tax rules.</p>
        ) : (
          <label htmlFor={selectId} className="flex items-center gap-2 text-sm">
            <span className="text-muted">Currency</span>
            <select id={selectId} value={active} onChange={(e) => setCurrencyRaw(e.target.value)} className="rounded-md border border-line-strong bg-surface px-2.5 py-1.5 text-sm">
              {CALC_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
        )}
        <CopyLink />
      </div>
      <C />
    </CurrencyCtx.Provider>
  );
}
