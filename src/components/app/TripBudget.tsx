"use client";

import Link from "next/link";
import { useState } from "react";
import { TRIP_LIMIT, tripBudgetAmount } from "@/domain/trip-budget";

const labels = ["Travel", "Stay", "Food", "Activities", "Buffer"];

function split(total: number, days: number) {
  const weights = days === 1 ? [45, 0, 30, 15] : [32, 30, 22, 6];
  const costs = weights.map((weight) => Math.floor(total * weight / 100));
  return [...costs, total - costs.reduce((sum, cost) => sum + cost, 0)];
}

export function TripBudget({ initialTotal, currency }: { initialTotal: number; currency: string }) {
  const money = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", { style: "currency", currency, maximumFractionDigits: 0 });
  const [budget, setBudget] = useState(String(initialTotal));
  const [destination, setDestination] = useState("");
  const [origin, setOrigin] = useState("");
  const [days, setDays] = useState(2);
  const [people, setPeople] = useState(1);
  const [amounts, setAmounts] = useState(() => split(initialTotal, 2));
  const total = tripBudgetAmount(budget);
  const allocated = amounts.reduce((sum, cost) => sum + cost, 0);
  const remaining = (total ?? 0) - allocated;
  const goal = new URLSearchParams({ trip: destination.trim() || "Trip", target: String(total ?? 0) });
  const input = "mt-1 block w-full rounded-md border border-line-strong bg-surface px-3 py-2";

  return (
    <div className="space-y-6">
      <div className="grid gap-3 sm:grid-cols-2">
        <label>Origin<input className={input} value={origin} onChange={(e) => setOrigin(e.target.value)} maxLength={80} placeholder="Starting city" /></label>
        <label>Destination<input className={input} value={destination} onChange={(e) => setDestination(e.target.value)} maxLength={60} placeholder="Destination city" /></label>
        <label>Days<input className={input} type="number" min={1} max={365} value={days} onChange={(e) => setDays(Math.min(365, Math.max(1, Number(e.target.value) || 1)))} /></label>
        <label>Travelers<input className={input} type="number" min={1} max={100} value={people} onChange={(e) => setPeople(Math.min(100, Math.max(1, Number(e.target.value) || 1)))} /></label>
        <label>Total group budget ({currency})<input className={input} type="number" min={1} max={TRIP_LIMIT} step={1} value={budget} onChange={(e) => setBudget(e.target.value)} /></label>
      </div>
      <p className="text-sm text-muted">{origin.trim() || "Your origin"} to {destination.trim() || "your destination"} · {days} days · {people} travelers. These are planning allocations. Check actual fares and rates before booking.</p>
      <button type="button" disabled={!total} onClick={() => total && setAmounts(split(total, days))} className="rounded-md border border-line-strong px-3 py-2 text-sm disabled:opacity-50">Reset amounts to suggested split</button>
      <div className="space-y-4">
        {labels.map((label, i) => (
          <label key={label} className="block">
            <span className="flex justify-between gap-2">{label}<span>{money.format(amounts[i])}</span></span>
            <input aria-label={label} className="w-full accent-[var(--primary)]" type="range" min={0} max={Math.max(total ?? 0, amounts[i])} value={amounts[i]} onChange={(e) => setAmounts((before) => before.map((amount, j) => i === j ? Number(e.target.value) : amount))} />
          </label>
        ))}
      </div>
      <p aria-live="polite">{total ? <>{money.format(allocated)} allocated · {money.format(Math.abs(remaining))} {remaining < 0 ? "over budget" : "remaining"} · {money.format(total / people)} budget per traveler</> : `Enter a whole amount between ${money.format(1)} and ${money.format(TRIP_LIMIT)}.`}</p>
      {total && remaining >= 0 ? <Link href={`/app/goals/new?${goal}`} className="inline-block rounded-md bg-primary px-4 py-2 font-semibold text-primary-fg">Create a savings goal</Link> : null}
    </div>
  );
}
