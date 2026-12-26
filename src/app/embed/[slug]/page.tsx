import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Calculator } from "@/components/tools/Calculators";
import { privatePageMetadata } from "@/config/seo";
import { BRAND } from "@/config/brand";
import { TOOLS, toolBySlug } from "@/content/tools";

/**
 * A calculator alone, for other sites to show in an iframe. It is kept out of search (the calculator's own page is
 * the one to rank) and is the only path that may be framed; see next.config.ts. The link inside credits FinTrack.
 */
export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const t = toolBySlug((await params).slug);
  return privatePageMetadata(t ? t.name : BRAND.name);
}

export default async function EmbedCalculator({ params }: { params: Promise<{ slug: string }> }) {
  const tool = toolBySlug((await params).slug);
  if (!tool) notFound();
  return (
    <main className="p-4">
      <Calculator kind={tool.kind} />
      <p className="mt-3 text-xs text-muted">
        <a href={`/tools/${tool.slug}`} target="_blank" rel="noopener" className="hover:underline">
          {tool.name} by {BRAND.name}
        </a>
        . Estimates only. Nothing typed here is saved.
      </p>
    </main>
  );
}
