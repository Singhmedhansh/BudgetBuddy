import type { Metadata } from "next";
import Link from "next/link";
import { ArticleBody } from "@/components/help/RichText";
import { PublicPage } from "@/components/landing/PublicPage";
import { BRAND } from "@/config/brand";
import { staticPageMetadata } from "@/config/seo";
import type { Block } from "@/content/help/articles";

export const metadata: Metadata = staticPageMetadata("about");

const SECTIONS: { heading: string; blocks: Block[] }[] = [
  {
    heading: "Why it exists",
    blocks: [{ t: "p", text: "Money gets scattered: balances live in several apps, subscriptions renew quietly, and a month-end total rarely matches memory. FinTrack keeps one record, so every figure can be followed back to the transactions behind it." }],
  },
  {
    heading: "Who it is for",
    blocks: [{ t: "list", items: ["Students stretching an allowance or stipend.", "Working people following salary, rent, EMIs and subscriptions.", "Couples and families sharing household bills while keeping personal spending personal."] }],
  },
  {
    heading: `How ${BRAND.assistantName} handles numbers`,
    blocks: [{ t: "p", text: `Amounts ${BRAND.assistantName} tells you about your money come from calculations on your records and are checked before you see them. ${BRAND.assistantName} asks before changing anything. See [how Finn keeps its numbers right](/help/how-finn-checks-numbers).` }],
  },
  {
    heading: "What FinTrack does not do",
    blocks: [{ t: "list", items: ["It does not connect to your bank or ask for your bank password.", "It cannot move money or pay bills.", "It is not a SEBI-registered investment adviser and does not recommend specific stocks, funds or policies."] }],
  },
  {
    heading: "Get in touch",
    blocks: [{ t: "p", text: "Questions, problems and ideas are welcome through [Contact us](/contact). How your records are protected is explained in [Security and privacy](/security)." }],
  },
];

export default function AboutPage() {
  return (
    <PublicPage>
      <h1 className="text-3xl font-semibold tracking-tight">About {BRAND.name}</h1>
      <p className="mt-2 max-w-[60ch] text-muted">
        {BRAND.name} is a personal expense tracker and budget app with an assistant called {BRAND.assistantName}. You tell it what you spent, and it helps you see where your money goes.
      </p>
      <div className="mt-10 space-y-10">
        {SECTIONS.map((s, i) => (
          <section key={s.heading} aria-labelledby={`s-${i}`}>
            <h2 id={`s-${i}`} className="mb-3 text-lg font-semibold">
              {s.heading}
            </h2>
            <ArticleBody blocks={s.blocks} />
          </section>
        ))}
      </div>
      <Link href="/signup" className="mt-10 inline-block rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
        Start free with {BRAND.assistantName}
      </Link>
    </PublicPage>
  );
}
