import type { Metadata } from "next";
import { NotificationsForm } from "@/components/app/settings-forms";
import { normalizeNotificationPrefs } from "@/domain/profile";
import { getContext } from "@/server/context";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage() {
  const { profile } = await getContext();
  return (
    <section aria-labelledby="notes">
      <h2 id="notes" className="mb-1 font-semibold">
        What you want to hear about
      </h2>
      <p className="mb-5 text-sm leading-relaxed text-muted">Bill and subscription reminders are emailed to you each morning (about 9 AM India time), on the day each item asks for (3 days before by default) and again on the due day, until you mark it paid. The other choices are saved now and will apply once those emails are switched on. There are no push notifications yet.</p>
      <NotificationsForm initial={normalizeNotificationPrefs(profile.notification_prefs)} />
    </section>
  );
}
