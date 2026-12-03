import type { Metadata } from "next";
import { privatePageMetadata } from "@/config/seo";
import Link from "next/link";
import { Suspense } from "react";
import { AuthShell, FormSkeleton } from "@/components/auth/AuthShell";
import { AuthDivider, PhoneSignIn, SignupForm, SocialButtons } from "@/components/auth/forms";
import { getEnabledProviders } from "@/lib/auth/providers";

import { billingEnabled } from "@/server/payments/config";
export const metadata: Metadata = privatePageMetadata("Create your account");

export default function SignupPage({ searchParams }: { searchParams: Promise<{ utm_content?: string }> }) {
  return (
    <AuthShell
      title="Create your account"
      description={billingEnabled() ? "Free to start. After you sign up you can start a 5-day free trial of FinTrack One from Settings, Plan and billing, or stay on the free plan." : "Free to start."}
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-primary hover:underline">
            Log in
          </Link>
        </>
      }
    >
      <Suspense fallback={<FormSkeleton />}>
        <SignupContent searchParams={searchParams} />
      </Suspense>
    </AuthShell>
  );
}

async function SignupContent({ searchParams }: { searchParams: Promise<{ utm_content?: string }> }) {
  const [{ social, phone }, { utm_content: campaign }] = await Promise.all([getEnabledProviders(), searchParams]);
  return (
    <div className="space-y-5">
      {social.length > 0 || phone ? (
        <>
          <div className="space-y-3">
            <SocialButtons providers={social} next="/app/onboarding" verb="Sign up" />
            {phone ? <PhoneSignIn mode="signup" next="/app/onboarding" /> : null}
          </div>
          <AuthDivider>or sign up with your email</AuthDivider>
        </>
      ) : null}
      <SignupForm campaign={typeof campaign === "string" && /^[a-f0-9-]{36}$/i.test(campaign) ? campaign : undefined} />
    </div>
  );
}
