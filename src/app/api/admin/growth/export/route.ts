import { createClient } from "@/lib/supabase/server";
import { isPlatformOwner } from "@/server/platform-owner";
import { toCsv } from "@/domain/csv";

export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const supabase = await createClient();
  if (!supabase) return new Response(null, { status: 404, headers });
  const { data: { user } } = await supabase.auth.getUser();
  if (!user || !isPlatformOwner(user)) return new Response(null, { status: 404, headers });
  const days = new URL(request.url).searchParams.get("days") === "7" ? 7 : 30;
  const { data, error } = await supabase.rpc("admin_growth_summary", { p_days: days });
  if (error || !data) return new Response("Growth figures are unavailable.", { status: 503, headers });
  const report = data as {
    tracked_from: string | null;
    daily: { day: string; signups: number; active: number }[];
  };
  const rows = report.daily.map((row) => [
    row.day, String(row.signups),
    report.tracked_from && row.day >= report.tracked_from ? String(row.active) : "",
  ]);
  return new Response(toCsv([["Day (IST)", "Verified profiles", "Active users"], ...rows]), {
    headers: { ...headers, "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="fintrack-growth-${days}-days.csv"` },
  });
}
