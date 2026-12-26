import Link from "next/link";
import { ArticleBody } from "@/components/help/RichText";
import { PublicPage } from "@/components/landing/PublicPage";
import { BRAND } from "@/config/brand";
import type { FeatureContent } from "@/content/features";

/** One public feature page: heading, plain sections and a way to start. */
export function FeaturePage({ content, children }: { content: FeatureContent; children?: React.ReactNode }) {
  return (
    <PublicPage>
      <h1 className="text-3xl font-semibold tracking-tight">{content.heading}</h1>
      <p className="mt-2 max-w-[60ch] text-muted">{content.intro}</p>
      <div className="mt-10 space-y-10">
        {content.sections.map((s, i) => (
          <section key={s.heading} aria-labelledby={`s-${i}`}>
            <h2 id={`s-${i}`} className="mb-3 text-lg font-semibold">
              {s.heading}
            </h2>
            <ArticleBody blocks={s.blocks} />
          </section>
        ))}
      </div>
      {children}
      <div className="mt-10 flex flex-wrap items-center gap-x-5 gap-y-3">
        <Link href="/signup" className="rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
          Start free with {BRAND.assistantName}
        </Link>
        <Link href="/pricing" className="text-sm font-medium text-primary hover:underline">
          See pricing
        </Link>
      </div>
    </PublicPage>
  );
}
