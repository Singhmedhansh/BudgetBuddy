import type { Metadata } from "next";
import { IdentifyVisitor } from "@/components/analytics/ProductAnalytics";
import { analyticsId } from "@/server/posthog";
import { Plus } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/brand/Logo";
import { BottomNav, SidebarNav } from "@/components/app/AppNav";
import { SpaceSwitcher } from "@/components/app/SpaceSwitcher";
import { AccountMenu } from "@/components/app/AccountMenu";
import { ProductActivity } from "@/components/app/ProductActivity";
import { FinnWidget } from "@/components/app/FinnWidget";
import { BackToTop } from "@/components/motion/BackToTop";
import { saveThemeAction } from "@/app/app/settings-actions";
import { ThemeSync } from "@/components/theme/ThemeSync";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { CalendarWeekStart } from "@/components/ui/DateField";
import { profileCompletion } from "@/domain/profile";
import { setFormatPrefs } from "@/lib/format-prefs";
import { regionalFormats } from "@/config/profile-options";
import { measureServer } from "@/server/perf";
import { avatarUrl } from "@/server/account";
import { isSampleSpace } from "@/server/sample-data";
import { getContext } from "@/server/context";
import { loadTrialStatus, trialCountdown } from "@/server/payments/trial-status";
import { privatePageMetadata } from "@/config/seo";
import { isPlatformOwner } from "@/server/platform-owner";

/** The whole signed-in app is private: never indexed, whatever a page inside sets for its title. */
export const metadata: Metadata = { robots: privatePageMetadata("").robots };

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}

/**
 * "Free trial · ends in 3 days", linking to Plan and billing. Shown only while a person is inside the free days of
 * FinTrack One (a subscription is running and nothing has been charged yet); renders nothing otherwise and never blocks the shell.
 */
async function TrialPill({ supabase }: { supabase: Awaited<ReturnType<typeof getContext>>["supabase"] }) {
  const t = await loadTrialStatus(supabase);
  if (!t.trialing || !t.endsAt) return null;
  return (
    <Link href="/app/billing" className="rounded-full bg-pos/15 px-2.5 py-1 text-xs font-medium text-pos-text transition-colors hover:bg-pos/25">
      Free trial · {trialCountdown(t.endsAt, new Date()).label.toLowerCase()}
    </Link>
  );
}

async function Shell({ children }: { children: React.ReactNode }) {
  const { supabase, user, profile, space, spaces, role } = await getContext();
  const name = profile.display_name || user.email || "Account";
  const completion = profileCompletion(profile);
  const avatar = measureServer("session.avatar", () => avatarUrl(supabase, profile));
  // Number and date preferences apply to everything rendered below this point in the request.
  const formats = regionalFormats(profile.country, space?.currency ?? profile.currency);
  setFormatPrefs({ numberLocale: profile.number_format ?? formats.numberLocale, dateFormat: profile.date_format ?? formats.dateFormat });
  return (
    <div className="min-h-screen md:grid md:grid-cols-[15.5rem_minmax(0,1fr)]">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-surface focus:p-3 focus:text-fg">Skip to content</a>
      {/* Sidebar: deep ink in both themes, so navigation reads as a fixed frame around the work */}
      <aside className="hidden bg-ink text-white md:sticky md:top-0 md:flex md:h-screen md:flex-col md:p-4">
        <Link href="/app" aria-label="FinTrack dashboard" className="rounded-md px-2 py-2 [&_span]:!text-white">
          <Logo />
        </Link>
        <div className="mt-4 text-white">
          <SpaceSwitcher spaces={spaces} activeId={space?.id ?? null} role={role} dark />
        </div>
        <div className="scroll-on-ink -mx-1 mt-5 flex-1 overflow-y-auto px-1">
          <SidebarNav />
        </div>
        <Link href="/help" className="mb-2 rounded-md px-3 py-2 text-sm text-white/60 transition-colors hover:bg-white/5 hover:text-white">
          Help Centre
        </Link>
        <Link href="/app/transactions/new" className="mb-1 flex items-center justify-center gap-2 rounded-full bg-mint px-3 py-2.5 text-center text-sm font-semibold text-ink transition-all hover:-translate-y-px hover:shadow-float">
          <Plus size={16} aria-hidden />
          Add transaction
        </Link>
      </aside>

      <div className="flex min-w-0 flex-col pb-20 md:pb-0">
        <header className="glass sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-x-0 border-t-0 px-5">
          <Link href="/app" className="md:hidden" aria-label="FinTrack dashboard">
            <Logo size={24} />
          </Link>
          <p className="hidden truncate text-sm text-muted md:block">{space?.name ?? "Set up your finances"}{role === "viewer" ? " · view only" : ""}</p>
          {isSampleSpace(space) ? <span className="rounded-full bg-warn/15 px-2.5 py-1 text-xs font-medium text-warn-text">Sample data · fictional</span> : null}
          <Suspense fallback={null}>
            <TrialPill supabase={supabase} />
          </Suspense>
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <ThemeToggle onChoose={saveThemeAction} />
            <Suspense fallback={<span aria-hidden className="h-9 w-9 rounded-full bg-sunken" />}>
              <AccountMenuWithAvatar avatar={avatar} name={name} email={user.email ?? ""} isPlatformOwner={isPlatformOwner(user)} profile={{ percent: completion.percent, status: completion.status }}>
                <div className="md:hidden">
                  <SpaceSwitcher spaces={spaces} activeId={space?.id ?? null} role={role} />
                </div>
              </AccountMenuWithAvatar>
            </Suspense>
          </div>
        </header>
        <main id="main" tabIndex={-1} className="mx-auto w-full max-w-5xl flex-1 scroll-mt-16 px-5 py-8 md:px-8 md:py-10">
          <CalendarWeekStart sundayFirst={profile.country === "US"}>{children}</CalendarWeekStart>
        </main>
      </div>
      <ThemeSync theme={profile.theme} />
      {analyticsId(user.id) ? <IdentifyVisitor id={analyticsId(user.id)!} /> : null}
      {profile.onboarding_completed_at ? <ProductActivity key={user.id} /> : null}
      <BottomNav />
      <BackToTop />
      <FinnWidget />
    </div>
  );
}

async function AccountMenuWithAvatar({ avatar, ...props }: Omit<React.ComponentProps<typeof AccountMenu>, "avatarUrl"> & {
  avatar: ReturnType<typeof avatarUrl>;
}) {
  return <AccountMenu {...props} avatarUrl={await avatar} />;
}

function ShellSkeleton() {
  return (
    <div className="min-h-screen md:grid md:grid-cols-[15.5rem_minmax(0,1fr)]" aria-busy="true">
      <div className="hidden bg-ink md:block" />
      <div className="space-y-4 p-8">
        <div className="h-8 w-48 animate-pulse rounded bg-line" />
        <div className="h-40 animate-pulse rounded-xl bg-line" />
      </div>
    </div>
  );
}
