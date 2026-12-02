"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { PROTECTED_CATEGORIES } from "@/config/categories";
import { atLeast, requireSpace } from "@/server/context";
import { friendlyDbError } from "@/server/ledger-write";

const PATH = "/app/settings/categories";
const isProtected = (name: string) => (PROTECTED_CATEGORIES as readonly string[]).includes(name);
const VIEW_ONLY = "You have view-only access to this space.";
const name = z.string({ message: "Give the category a name." }).trim().min(1, "Give the category a name.").max(60, "Use 60 characters or fewer.");
const back = (key: "error" | "added" | "renamed" | "hidden" | "restored", value = "1") => redirect(`${PATH}?${key}=${encodeURIComponent(value)}`);

async function nameTaken(ctx: Awaited<ReturnType<typeof requireSpace>>, kind: string, wanted: string, exceptId?: string) {
  const { data } = await ctx.supabase.from("categories").select("id,name").eq("space_id", ctx.space.id).eq("kind", kind);
  return (data ?? []).some((c) => c.id !== exceptId && String(c.name).trim().toLowerCase() === wanted.toLowerCase());
}

export async function addCategoryAction(form: FormData) {
  const ctx = await requireSpace();
  if (!atLeast(ctx.role, "editor")) back("error", VIEW_ONLY);
  const p = z.object({ name, kind: z.enum(["expense", "income"], { message: "Choose expense or income." }) }).safeParse(Object.fromEntries(form));
  if (!p.success) back("error", p.error.issues[0]?.message ?? "Check the category and try again.");
  const { name: n, kind } = p.data!;
  if (await nameTaken(ctx, kind, n)) back("error", `You already have a ${kind} category called ${n}.`);
  const { error } = await ctx.supabase.from("categories").insert({ space_id: ctx.space.id, name: n, kind });
  if (error) back("error", friendlyDbError(error.message));
  revalidatePath("/app", "layout");
  back("added", n);
}

export async function renameCategoryAction(form: FormData) {
  const ctx = await requireSpace();
  if (!atLeast(ctx.role, "editor")) back("error", VIEW_ONLY);
  const p = z.object({ id: z.string().uuid(), name }).safeParse(Object.fromEntries(form));
  if (!p.success) back("error", p.error.issues[0]?.message ?? "Check the name and try again.");
  const { id, name: n } = p.data!;
  const { data: cat } = await ctx.supabase.from("categories").select("id,name,kind").eq("id", id).eq("space_id", ctx.space.id).maybeSingle();
  if (!cat || (cat.kind !== "expense" && cat.kind !== "income")) back("error", "That category could not be found.");
  if (isProtected(String(cat!.name))) back("error", `${cat!.name} is used when a category is not chosen, so it cannot be renamed.`);
  if (await nameTaken(ctx, String(cat!.kind), n, id)) back("error", `You already have a ${cat!.kind} category called ${n}.`);
  const { error } = await ctx.supabase.from("categories").update({ name: n }).eq("id", id).eq("space_id", ctx.space.id);
  if (error) back("error", friendlyDbError(error.message));
  revalidatePath("/app", "layout");
  back("renamed", n);
}

/** Hiding keeps every past transaction and budget as it was; the category just stops appearing for new ones. */
export async function setCategoryHiddenAction(form: FormData) {
  const ctx = await requireSpace();
  if (!atLeast(ctx.role, "editor")) back("error", VIEW_ONLY);
  const p = z.object({ id: z.string().uuid(), hide: z.enum(["yes", "no"]) }).safeParse(Object.fromEntries(form));
  if (!p.success) back("error", "That category could not be found.");
  const { id, hide } = p.data!;
  const { data: cat } = await ctx.supabase.from("categories").select("id,name,kind").eq("id", id).eq("space_id", ctx.space.id).maybeSingle();
  if (!cat || (cat.kind !== "expense" && cat.kind !== "income")) back("error", "That category could not be found.");
  if (hide === "yes" && isProtected(String(cat!.name))) back("error", `${cat!.name} is used when a category is not chosen, so it cannot be hidden.`);
  const { error } = await ctx.supabase.from("categories").update({ archived_at: hide === "yes" ? new Date().toISOString() : null }).eq("id", id).eq("space_id", ctx.space.id);
  if (error) back("error", friendlyDbError(error.message));
  revalidatePath("/app", "layout");
  back(hide === "yes" ? "hidden" : "restored", String(cat!.name));
}
