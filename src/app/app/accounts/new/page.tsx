import type { Metadata } from "next";
import { AccountForm } from "@/components/app/forms";
import { PageHeader } from "@/components/app/ui";
import { requireSpace } from "@/server/context";

export const metadata: Metadata = { title: "Add account" };

export default async function NewAccountPage() {
  const { space } = await requireSpace();
  return (
    <div className="max-w-lg">
      <PageHeader back={{ href: "/app/accounts" }} title="Add account" description="Enter today’s balance, including zero, to keep earlier entries out of that balance. Leave it blank to calculate the balance from all recorded transactions." />
      <AccountForm mode="page" currency={space.currency} cancelHref="/app/accounts" />
    </div>
  );
}
