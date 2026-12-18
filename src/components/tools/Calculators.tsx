"use client";

import { useId, useState } from "react";
import {
  budgetSplit,
  emergencyFund,
  emi,
  formatInr,
  inHandSalary,
  monthlyForGoal,
  NEW_REGIME,
  parseAmount,
  sip,
  studentBudget,
} from "@/domain/calculators";
import type { ToolKind } from "@/content/tools";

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

function Frame({ children, result }: { children: React.ReactNode; result: React.ReactNode }) {
  return (
    <div className="grid gap-6 rounded-xl border border-line bg-surface p-5 sm:grid-cols-2 sm:p-6">
      <form className="space-y-4" onSubmit={(e) => e.preventDefault()}>
        {children}
      </form>
      <div>{result}</div>
    </div>
  );
}

function BudgetCalc() {
  const [pay, setPay] = useState("40,000");
  const [needs, setNeeds] = useState("50");
  const [wants, setWants] = useState("30");
  const n = parseAmount(needs);
  const w = parseAmount(wants);
  const s = Math.max(0, 100 - n - w);
  const r = budgetSplit(parseAmount(pay), { needs: n, wants: w, savings: s });
  return (
    <Frame
      result={
        <Results
          headline={{ label: "Save or invest each month", value: formatInr(r.savings) }}
          rows={[
            { label: `Needs (${n}%)`, value: formatInr(r.needs) },
            { label: `Wants (${w}%)`, value: formatInr(r.wants) },
            { label: `Savings (${s}%)`, value: formatInr(r.savings) },
          ]}
        />
      }
    >
      <Field label="Monthly take-home pay" suffix="₹" value={pay} onChange={setPay} hint="What reaches your bank account after tax and PF." />
      <Field label="Needs" suffix="%" value={needs} onChange={setNeeds} hint="Rent, groceries, bills, travel to work, EMIs." />
      <Field label="Wants" suffix="%" value={wants} onChange={setWants} hint="Eating out, shopping, trips, subscriptions. Savings get the rest." />
    </Frame>
  );
}

function SipCalc() {
  const [monthly, setMonthly] = useState("5,000");
  const [rate, setRate] = useState("12");
  const [years, setYears] = useState("10");
  const r = sip(parseAmount(monthly), parseAmount(rate), parseAmount(years));
  return (
    <Frame
      result={
        <Results
          headline={{ label: "Estimated value at the end", value: formatInr(r.futureValue) }}
          rows={[
            { label: "You put in", value: formatInr(r.invested) },
            { label: "Estimated gains", value: formatInr(r.gains) },
          ]}
        />
      }
    >
      <Field label="Monthly SIP amount" suffix="₹" value={monthly} onChange={setMonthly} />
      <Field label="Expected yearly return" suffix="%" value={rate} onChange={setRate} hint="An assumption, not a promise. Returns go up and down." />
      <Field label="Years" value={years} onChange={setYears} />
    </Frame>
  );
}

function EmiCalc() {
  const [amount, setAmount] = useState("5,00,000");
  const [rate, setRate] = useState("10.5");
  const [months, setMonths] = useState("36");
  const r = emi(parseAmount(amount), parseAmount(rate), parseAmount(months));
  return (
    <Frame
      result={
        <Results
          headline={{ label: "Monthly EMI", value: formatInr(r.emi) }}
          rows={[
            { label: "Total interest", value: formatInr(r.totalInterest) },
            { label: "Total you repay", value: formatInr(r.totalPaid) },
          ]}
        />
      }
    >
      <Field label="Loan amount" suffix="₹" value={amount} onChange={setAmount} />
      <Field label="Interest rate per year" suffix="%" value={rate} onChange={setRate} />
      <Field label="Tenure" suffix="months" value={months} onChange={setMonths} hint="5 years is 60 months." />
    </Frame>
  );
}

function GoalCalc() {
  const [goal, setGoal] = useState("1,00,000");
  const [saved, setSaved] = useState("10,000");
  const [months, setMonths] = useState("12");
  const [rate, setRate] = useState("0");
  const monthly = monthlyForGoal(parseAmount(goal), parseAmount(saved), parseAmount(months), parseAmount(rate));
  return (
    <Frame
      result={
        <Results
          headline={{ label: "Save each month", value: formatInr(monthly) }}
          rows={[
            { label: "Still to save", value: formatInr(Math.max(0, parseAmount(goal) - parseAmount(saved))) },
            { label: "Per week, roughly", value: formatInr(Math.ceil((monthly * 12) / 52)) },
          ]}
        />
      }
    >
      <Field label="Goal amount" suffix="₹" value={goal} onChange={setGoal} />
      <Field label="Already saved" suffix="₹" value={saved} onChange={setSaved} />
      <Field label="Months until you need it" value={months} onChange={setMonths} />
      <Field label="Interest or return per year" suffix="%" value={rate} onChange={setRate} hint="Leave at 0 for a savings account you won't count on." />
    </Frame>
  );
}

function EmergencyCalc() {
  const [essentials, setEssentials] = useState("25,000");
  const [cover, setCover] = useState("6");
  const [saved, setSaved] = useState("30,000");
  const [monthly, setMonthly] = useState("8,000");
  const r = emergencyFund(parseAmount(essentials), parseAmount(cover), parseAmount(saved), parseAmount(monthly));
  const when = r.monthsToReach === null ? "Add a monthly amount" : r.monthsToReach === 0 ? "Already there" : `${r.monthsToReach} months`;
  return (
    <Frame
      result={
        <Results
          headline={{ label: "Emergency fund target", value: formatInr(r.target) }}
          rows={[
            { label: "Still to save", value: formatInr(r.gap) },
            { label: "Time to reach it", value: when },
          ]}
        />
      }
    >
      <Field label="Essential spending per month" suffix="₹" value={essentials} onChange={setEssentials} hint="Rent, food, bills, EMIs and insurance. Leave out treats." />
      <Field label="Months to cover" value={cover} onChange={setCover} hint="3 to 6 is common. More if your income is irregular." />
      <Field label="Already set aside" suffix="₹" value={saved} onChange={setSaved} />
      <Field label="You can add each month" suffix="₹" value={monthly} onChange={setMonthly} />
    </Frame>
  );
}

const STUDENT_LINES = [
  ["Rent or hostel", "6,000"],
  ["Food and mess", "4,000"],
  ["Travel", "1,000"],
  ["Phone and internet", "400"],
  ["Books and college", "500"],
  ["Going out and shopping", "1,500"],
] as const;

function StudentCalc() {
  const [income, setIncome] = useState("15,000");
  const [lines, setLines] = useState<string[]>(STUDENT_LINES.map((l) => l[1]));
  const r = studentBudget(
    parseAmount(income),
    STUDENT_LINES.map((l, i) => ({ label: l[0], amount: parseAmount(lines[i]) })),
  );
  const over = r.left < 0;
  return (
    <Frame
      result={
        <Results
          headline={{ label: over ? "Over budget by" : "Left at the end of the month", value: formatInr(Math.abs(r.left)) }}
          rows={[
            { label: "Spending", value: formatInr(r.spending) },
            { label: "Spare money per day", value: over ? "₹0" : formatInr(r.perDay) },
            ...r.lines.filter((l) => l.amount > 0).map((l) => ({ label: l.label, value: `${l.share}% of money in` })),
          ]}
        />
      }
    >
      <Field label="Money in each month" suffix="₹" value={income} onChange={setIncome} hint="Allowance, stipend, part-time pay." />
      {STUDENT_LINES.map((l, i) => (
        <Field key={l[0]} label={l[0]} suffix="₹" value={lines[i]} onChange={(v) => setLines((cur) => cur.map((x, j) => (j === i ? v : x)))} />
      ))}
    </Frame>
  );
}

function SalaryCalc() {
  const [ctc, setCtc] = useState("12,00,000");
  const [basic, setBasic] = useState("50");
  const [pt, setPt] = useState("2,500");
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

export function Calculator({ kind }: { kind: ToolKind }) {
  const C = CALCULATORS[kind];
  return <C />;
}
