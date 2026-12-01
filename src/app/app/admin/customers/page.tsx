import type { Metadata } from "next";
import { PageHeader } from "@/components/app/ui";
import { requirePlatformOwner } from "@/server/admin-context";
import { LookupForm } from "./LookupForm";

export const metadata: Metadata = { title: "Customers and billing" };

export default async function CustomersPage() {
  await requirePlatformOwner();
  return (
    <>
      <PageHeader title="Customers and billing" description="Look up a FinTrack customer by exact email to see account status, plan, recent subscriptions and payments." />
      <LookupForm />
    </>
  );
}
