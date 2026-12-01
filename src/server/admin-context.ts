import { notFound } from "next/navigation";
import { getContext } from "./context";
import { isPlatformOwner } from "./platform-owner";

export async function requirePlatformOwner() {
  const ctx = await getContext();
  if (!isPlatformOwner(ctx.user)) notFound();
  return ctx;
}
