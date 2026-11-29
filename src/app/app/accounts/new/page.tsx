import type { Metadata } from "next";
import { AccountForm } from "@/components/app/forms";
import { PageHeader } from "@/components/app/ui";
import { requireSpace } from "@/server/context";

export const metadata: Metadata = { title: "Add account" };

export default async function NewAccountPage() {
  const { space } = await requireSpace();
  return (
    <div className="max-w-lg">
      <PageHeader back={{ href: "/app/accounts" }} title="Add account" description="Enter the balance as it is today. Entries you record or import with an earlier date show in reports but do not change it." />
      <AccountForm mode="page" currency={space.currency} cancelHref="/app/accounts" />
    </div>
  );
}
