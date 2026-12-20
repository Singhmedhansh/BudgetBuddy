import { addDays, nextDue, type Frequency } from "./recurrence";

/**
 * Which bills and subscriptions to remind someone about today. The daily job calls this once per space with the
 * space's local date, so each due date gets at most two emails: one `remind_days` before it (the lead the person chose
 * on the item) and one on the day itself. Nothing is sent for a due date already marked paid, for paused or cancelled
 * items, or for expected income.
 */
export interface ReminderItem {
  id: string;
  kind: "bill" | "subscription" | "income";
  name: string;
  amount: number;
  currency: string;
  frequency: Frequency;
  firstDue: string;
  endsOn: string | null;
  remindDays: number;
  status: "active" | "paused" | "cancelled";
}

export interface DueReminder {
  itemId: string;
  kind: "bill" | "subscription";
  name: string;
  amount: number;
  currency: string;
  due: string;
  /** Whole days from today to the due date: 0 means due today. */
  daysLeft: number;
}

export function remindersDue(items: ReminderItem[], paid: ReadonlySet<string>, today: string): DueReminder[] {
  const out: DueReminder[] = [];
  for (const item of items) {
    if (item.status !== "active" || item.kind === "income") continue;
    const lead = Math.max(0, Math.min(60, Math.trunc(item.remindDays)));
    const due = nextDue({ frequency: item.frequency, firstDue: item.firstDue, endsOn: item.endsOn }, today);
    if (!due || paid.has(`${item.id}:${due}`)) continue;
    let daysLeft: number | null = null;
    if (due === today) daysLeft = 0;
    else if (lead > 0 && due === addDays(today, lead)) daysLeft = lead;
    if (daysLeft === null) continue;
    out.push({ itemId: item.id, kind: item.kind, name: item.name, amount: item.amount, currency: item.currency, due, daysLeft });
  }
  return out.sort((a, b) => a.daysLeft - b.daysLeft || a.due.localeCompare(b.due) || a.name.localeCompare(b.name));
}

/** "today", "tomorrow" or "in 3 days". */
export function whenLabel(daysLeft: number): string {
  if (daysLeft <= 0) return "today";
  if (daysLeft === 1) return "tomorrow";
  return `in ${daysLeft} days`;
}
