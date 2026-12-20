import { BRAND } from "@/config/brand";
import { formatMoney, type CurrencyCode } from "@/domain/money";
import { normalizeNotificationPrefs } from "@/domain/profile";
import { localDate } from "@/domain/period";
import { addDays } from "@/domain/recurrence";
import { remindersDue, whenLabel, type DueReminder, type ReminderItem } from "@/domain/reminders";
import type { createAdminClient } from "./admin";
import { emailConfigured, sendEmail } from "./email";
import { renderFinTrackEmail } from "./import-email-template";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

export interface ReminderRunResult {
  email: boolean;
  people: number;
  sent: number;
  failed: number;
}

const isoToday = (timeZone: string) => {
  let tz = timeZone;
  try {
    new Intl.DateTimeFormat("en-CA", { timeZone: tz });
  } catch {
    tz = "Asia/Kolkata";
  }
  const d = localDate(new Date(), tz);
  return `${d.year}-${String(d.month).padStart(2, "0")}-${String(d.day).padStart(2, "0")}`;
};

/** Addresses that can never receive mail (RFC 2606 and 6761 names), used by test accounts. Sending to them only bounces. */
export function undeliverable(email: string): boolean {
  const domain = email.split("@").pop()?.toLowerCase().trim() ?? "";
  if (!domain || !domain.includes(".")) return true;
  if (["example.com", "example.net", "example.org"].includes(domain)) return true;
  return /\.(test|example|invalid|localhost)$/.test(domain);
}

const longDate = (iso: string) =>
  new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${iso}T00:00:00Z`));

/** One email per person, listing every bill and subscription that needs them today across their real spaces. */
export function renderReminderEmail(origin: string, firstName: string | null, items: (DueReminder & { space: string; multiSpace: boolean })[]) {
  const line = (r: (typeof items)[number]) =>
    `${r.name}: ${formatMoney(r.amount, r.currency as CurrencyCode)} ${r.kind === "subscription" ? "renews" : "is due"} ${whenLabel(r.daysLeft)} (${longDate(r.due)})${r.multiSpace ? ` in ${r.space}` : ""}.`;
  const first = items[0];
  const subject =
    items.length === 1
      ? `${first.name} ${first.kind === "subscription" ? "renews" : "is due"} ${whenLabel(first.daysLeft)}`
      : `${items.length} payments coming up${items.some((r) => r.daysLeft === 0) ? ", one due today" : ""}`;
  const hello = firstName ? `Hi ${firstName}, ` : "";
  const body = `${hello}${items.length === 1 ? "here is a reminder for a payment you track in" : "here are the payments you track in"} ${BRAND.name}. ${items.map(line).join(" ")} Once you have paid, mark it paid so your balance stays right.`;
  const rendered = renderFinTrackEmail({
    name: BRAND.name,
    assistant: BRAND.assistantName,
    helpUrl: new URL("/help", origin).href,
    iconUrl: new URL("/brand/finn-email-mark.png", origin).href,
    title: items.length === 1 ? subject : "Payments coming up",
    preview: line(first),
    body,
    action: { label: "Open your bills", url: new URL("/app/calendar", origin).href },
    highlight: {
      title: "Too many reminders?",
      text: "Change how far ahead each item reminds you on the item itself, or turn reminders off in Settings, Notifications.",
      link: { label: "Notification settings", url: new URL("/app/settings/notifications", origin).href },
    },
    helpPrompt: "Questions about reminders?",
  });
  return { subject, ...rendered };
}

/**
 * The daily bill and subscription reminder run. Reads with the service key, because it acts for everyone at once, and
 * sends nothing for sample spaces, for people who turned the reminder off, or when email is not configured. Each email
 * carries an idempotency key for that person and day, so a repeated run on the same day does not send twice.
 */
export async function sendDueReminders(admin: Admin, origin: string, deadline: number): Promise<ReminderRunResult> {
  const out: ReminderRunResult = { email: emailConfigured(), people: 0, sent: 0, failed: 0 };
  if (!out.email) return out;

  const { data: items } = await admin
    .from("recurring_items")
    .select("id, space_id, kind, name, amount, currency, frequency, first_due, ends_on, remind_days, status")
    .eq("status", "active")
    .in("kind", ["bill", "subscription"])
    .limit(5000);
  if (!items?.length) return out;

  const spaceIds = [...new Set(items.map((i) => i.space_id as string))];
  const [{ data: spaces }, { data: members }, { data: payments }] = await Promise.all([
    admin.from("financial_spaces").select("id, name, is_sample").in("id", spaceIds),
    admin.from("financial_space_members").select("space_id, user_id").in("space_id", spaceIds),
    admin
      .from("recurring_payments")
      .select("item_id, due_date")
      .in("item_id", items.map((i) => i.id as string))
      .gte("due_date", addDays(isoToday("UTC"), -2)),
  ]);
  const realSpaces = new Map(
    (spaces ?? []).filter((s) => !s.is_sample && !String(s.name).startsWith("Sample data")).map((s) => [s.id as string, s.name as string]),
  );
  const paid = new Set((payments ?? []).map((p) => `${p.item_id}:${p.due_date}`));
  const bySpace = new Map<string, ReminderItem[]>();
  for (const i of items) {
    if (!realSpaces.has(i.space_id as string)) continue;
    const list = bySpace.get(i.space_id as string) ?? [];
    list.push({
      id: i.id as string,
      kind: i.kind as ReminderItem["kind"],
      name: i.name as string,
      amount: Number(i.amount),
      currency: i.currency as string,
      frequency: i.frequency as ReminderItem["frequency"],
      firstDue: i.first_due as string,
      endsOn: (i.ends_on as string | null) ?? null,
      remindDays: Number(i.remind_days),
      status: i.status as ReminderItem["status"],
    });
    bySpace.set(i.space_id as string, list);
  }

  const spacesOf = new Map<string, string[]>();
  for (const m of members ?? []) {
    if (!bySpace.has(m.space_id as string)) continue;
    const list = spacesOf.get(m.user_id as string) ?? [];
    list.push(m.space_id as string);
    spacesOf.set(m.user_id as string, list);
  }
  if (!spacesOf.size) return out;

  const { data: profiles } = await admin
    .from("profiles")
    .select("user_id, display_name, timezone, notification_prefs")
    .in("user_id", [...spacesOf.keys()]);

  for (const p of profiles ?? []) {
    if (Date.now() > deadline) break;
    const prefs = normalizeNotificationPrefs(p.notification_prefs);
    if (!prefs.bill_reminders && !prefs.subscription_reminders) continue;
    const today = isoToday((p.timezone as string) || "Asia/Kolkata");
    const mySpaces = spacesOf.get(p.user_id as string) ?? [];
    const due = mySpaces.flatMap((sid) =>
      remindersDue(bySpace.get(sid) ?? [], paid, today)
        .filter((r) => (r.kind === "bill" ? prefs.bill_reminders : prefs.subscription_reminders))
        .map((r) => ({ ...r, space: realSpaces.get(sid)!, multiSpace: mySpaces.length > 1 })),
    );
    if (!due.length) continue;
    due.sort((a, b) => a.daysLeft - b.daysLeft || a.due.localeCompare(b.due));
    out.people++;
    try {
      const { data: found } = await admin.auth.admin.getUserById(p.user_id as string);
      const to = found?.user?.email;
      if (!to || undeliverable(to)) {
        out.people--;
        continue;
      }
      const firstName = (p.display_name as string | null)?.trim().split(/\s+/)[0] || null;
      const msg = renderReminderEmail(origin, firstName, due);
      const res = await sendEmail({ to, ...msg, idempotencyKey: `bill-reminders/${p.user_id}/${today}` });
      if (res === "sent") out.sent++;
      else out.failed++;
    } catch {
      out.failed++;
    }
  }
  return out;
}
