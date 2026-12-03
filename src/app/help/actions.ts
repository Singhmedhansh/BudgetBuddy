"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { bySlug } from "@/content/help/articles";
import { createClient } from "@/lib/supabase/server";
import { clientIp } from "@/server/client-ip";
import { hashKey, hourWindow, withinLimit } from "@/server/rate-limit";

/** Helpfulness votes one network address may send per hour. The database also caps the whole site per hour. */
const FEEDBACK_PER_IP_HOUR = 20;

export interface FeedbackState {
  done?: boolean;
  error?: string;
}

export async function submitHelpFeedback(_: FeedbackState | undefined, form: FormData): Promise<FeedbackState> {
  const parsed = z
    .object({ slug: z.string().refine((s) => !!bySlug(s), "Unknown article."), helpful: z.enum(["yes", "no"]), comment: z.string().max(1000).optional() })
    .safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "That did not send. Try again." };
  if (!(await withinLimit("help_feedback_ip_hour", hashKey("ip", clientIp(await headers())), hourWindow(), FEEDBACK_PER_IP_HOUR))) return { error: "Too much feedback right now. Try again later." };
  const supabase = await createClient();
  if (!supabase) return { error: "Feedback is not available right now." };
  const { error } = await supabase.rpc("submit_help_feedback", {
    p_slug: parsed.data.slug,
    p_helpful: parsed.data.helpful === "yes",
    p_comment: parsed.data.comment?.trim() || null,
  });
  if (error) return { error: error.message.includes("rate_limited") ? "Too much feedback right now. Try again later." : "That did not send. Try again." };
  return { done: true };
}
