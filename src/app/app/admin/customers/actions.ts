"use server";

import { z } from "zod";
import { requirePlatformOwner } from "@/server/admin-context";

type BillingRecord = { provider: string; status: string; currency: string; amount_minor: number; created_at: string };
type Customer = {
  email: string;
  verified: boolean;
  created_at: string;
  onboarded_at: string | null;
  country: string | null;
  last_active: string | null;
  plan: string;
  subscriptions: (BillingRecord & { provider_subscription_id: string; interval: string; current_period_end: string | null; cancel_at_period_end: boolean })[];
  payments: (BillingRecord & { provider_payment_id: string; paid_at: string | null })[];
};

export type LookupState = { customer?: Customer; error?: string };

export async function lookupCustomer(_: LookupState, form: FormData): Promise<LookupState> {
  const { supabase } = await requirePlatformOwner();
  const email = z.string().trim().max(254).pipe(z.email()).safeParse(form.get("email"));
  if (!email.success) return { error: "Enter the customer’s full email address." };
  const { data, error } = await supabase.rpc("admin_customer_lookup", { p_email: email.data });
  if (error) return { error: "Customer lookup is unavailable." };
  if (!data) return { error: "No FinTrack profile matches that address." };
  return { customer: data as Customer };
}
