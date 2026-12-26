import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { Crumbs, Faqs, PillLinks, SignupBox } from "@/components/seo-pages/Parts";
import { Calculator } from "@/components/tools/Calculators";
import { pageMetadata } from "@/config/seo";
import { breadcrumbData, faqStructuredData } from "@/config/structured-data";
import { COUNTRY_TOOL_PAGES, countryToolPage } from "@/content/country-tools";
import { toolBySlug } from "@/content/tools";

export function generateStaticParams() {
  return COUNTRY_TOOL_PAGES.map((p) => ({ slug: p.toolSlug, country: p.country.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string; country: string }> }): Promise<Metadata> {
  const { slug, country } = await params;
  const p = countryToolPage(slug, country);
  if (!p) return {};
  return pageMetadata({ title: p.title, description: p.description, path: p.path, absoluteTitle: true });
}

export default async function CountryToolView({ params }: { params: Promise<{ slug: string; country: string }> }) {
  const { slug, country } = await params;
  const page = countryToolPage(slug, country);
  const tool = toolBySlug(slug);
  if (!page || !tool) notFound();

  return (
    <PublicPage width="max-w-4xl">
      <JsonLd data={faqStructuredData(page.path, page.faqs)} />
      <JsonLd
        data={breadcrumbData([
          { name: "Free calculators", path: "/tools" },
          { name: tool.name, path: `/tools/${tool.slug}` },
          { name: page.country.short, path: page.path },
        ])}
      />
      <Crumbs trail={[{ name: "Free calculators", path: "/tools" }, { name: tool.name, path: `/tools/${tool.slug}` }, { name: page.country.short }]} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">{page.h1}</h1>
      <p className="mt-2 max-w-[62ch] text-muted">{page.intro}</p>
      <div className="mt-8">
        <Calculator kind={tool.kind} currency={page.country.currency} defaults={page.defaults} />
      </div>
      <p className="mt-3 text-xs text-muted">Estimates only, for planning. Nothing you type here is saved or sent anywhere.</p>
      <Faqs faqs={page.faqs} />
      <p className="mt-6 text-sm">
        <Link href={`/tools/${tool.slug}`} className="text-primary hover:underline">
          How the {tool.name} works
        </Link>
      </p>
      <SignupBox
        heading="See your real numbers"
        body={`FinTrack works in ${page.country.currency} and 37 other currencies: import a bank statement or tell Finn what you spent, and set budgets that warn you before you go over. It is free to start.`}
      />
      <PillLinks
        heading="Same calculator elsewhere"
        links={COUNTRY_TOOL_PAGES.filter((p) => p.toolSlug === page.toolSlug && p.country.slug !== page.country.slug).map((p) => ({ href: p.path, label: p.country.short }))}
      />
    </PublicPage>
  );
}
