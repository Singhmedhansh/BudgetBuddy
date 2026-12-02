import type { Metadata } from "next";
import { RecurringList } from "@/components/app/RecurringList";
import { requireSpace } from "@/server/context";
import { listRecurring, todayFor } from "@/server/planning";

export const metadata: Metadata = { title: "Bills" };

export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const ctx = await requireSpace();
  const items = await listRecurring(ctx, "bill");
  return <RecurringList kind="bill" items={items} currency={ctx.space.currency} today={todayFor(ctx)} flags={{ added: sp.added, settled: sp.settled, updated: sp.updated, error: sp.error }} />;
}
