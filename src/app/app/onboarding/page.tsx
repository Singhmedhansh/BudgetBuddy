import type { Metadata } from "next";
import { completeOnboarding, skipAccountStep } from "@/app/app/actions";
import { AccountForm, ProfileStepForm } from "@/components/app/forms";
import { SubmitButton } from "@/components/auth/fields";
import { getContext } from "@/server/context";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Set up FinTrack" };

/**
 * Setup is resumable: the step is derived from what already exists, so leaving
 * and coming back continues where the user stopped, and nothing is forced.
 */
export default async function OnboardingPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { supabase, profile, space } = await getContext();
  const { error } = await searchParams;
  if (profile.onboarding_completed_at) redirect("/app");

  let step: 1 | 2 | 3 = 1;
  let hasAccount = false;
  if (space) {
    const { data: accounts } = await supabase.from("accounts").select("id").eq("space_id", space.id).is("archived_at", null).limit(1);
    hasAccount = Boolean(accounts?.length);
    step = hasAccount || profile.onboarding_state.accountSkipped ? 3 : 2;
  }

  return (
    <div className="mx-auto max-w-lg">
      <p className="text-sm text-muted" aria-live="polite">
        Step {step} of 3
      </p>
      {step === 1 ? (
        <>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Welcome to FinTrack</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">Choose your country, account currency, and timezone. Your starting categories depend on how you use FinTrack.</p>
          <div className="mt-8">
            <ProfileStepForm defaults={{ currency: profile.currency, timezone: profile.timezone, country: profile.country }} />
          </div>
        </>
      ) : null}
      {step === 2 && space ? (
        <>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Add your first account</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">Give your account a name and enter its balance today. You can add the rest later.</p>
          <div className="mt-8">
            <AccountForm mode="onboarding" currency={space.currency} />
          </div>
          <form action={skipAccountStep} className="mt-4">
            <button type="submit" className="text-sm text-muted underline hover:text-fg">
              Skip for now
            </button>
          </form>
        </>
      ) : null}
      {step === 3 ? (
        <>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight">Start tracking your spending</h1>
          <p className="mt-2 max-w-[52ch] text-sm leading-relaxed text-muted">
            {hasAccount ? "Record a first expense with Finn or import a bank statement. Once you confirm, open Analytics to see the spending you recorded." : "You can add an account from your dashboard whenever you are ready to record spending."}
          </p>
          {error === "save" ? <p role="alert" className="mt-4 text-sm text-neg-text">Could not finish setup. Please try again.</p> : null}
          <form action={completeOnboarding} className="mt-8 flex flex-wrap items-center gap-4">
            <SubmitButton pendingLabel="Opening FinTrack">Go to my dashboard</SubmitButton>
            {hasAccount ? <button type="submit" name="next" value="finn" className="text-sm font-medium text-primary underline underline-offset-4">
              Record an expense with Finn
            </button> : null}
            {hasAccount ? <button type="submit" name="next" value="import" className="text-sm font-medium text-primary underline underline-offset-4">
              Import a statement
            </button> : null}
          </form>
        </>
      ) : null}
    </div>
  );
}
