import type { Metadata } from "next";
import { RecurringEditPage } from "@/components/app/RecurringEditPage";

export const metadata: Metadata = { title: "Edit expected income" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <RecurringEditPage kind="income" id={(await params).id} />;
}
