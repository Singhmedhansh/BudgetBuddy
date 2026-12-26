import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PublicPage } from "@/components/landing/PublicPage";
import { JsonLd } from "@/components/seo/JsonLd";
import { Crumbs, Faqs, PillLinks, SignupBox } from "@/components/seo-pages/Parts";
import { pageMetadata } from "@/config/seo";
import { breadcrumbData, faqStructuredData } from "@/config/structured-data";
import { BANK_PAGES, bankPageBySlug } from "@/content/bank-pages";

export function generateStaticParams() {
  return BANK_PAGES.map((p) => ({ bank: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ bank: string }> }): Promise<Metadata> {
  const p = bankPageBySlug((await params).bank);
  if (!p) return {};
  return pageMetadata({ title: p.title, description: p.description, path: `/bank-statement-import/${p.slug}`, absoluteTitle: true });
}

export default async function BankPageView({ params }: { params: Promise<{ bank: string }> }) {
  const page = bankPageBySlug((await params).bank);
  if (!page) notFound();
  const path = `/bank-statement-import/${page.slug}`;
  const faqs = [
    {
      q: `Can I import a password-protected ${page.short} PDF statement?`,
      a: "Yes. Type the PDF's password when you choose the file. The password opens the file in memory for that one import and is never saved, logged or sent to an AI. The email the statement came with usually says what the password is.",
    },
    {
      q: `My ${page.short} statement is an Excel file. Can I use it?`,
      a: "Open it in Excel or Google Sheets and save it as CSV UTF-8, then import the CSV. FinTrack reads CSV and PDF files.",
    },
    {
      q: "Will importing twice create duplicates?",
      a: "No. Importing the same file again skips rows already imported, and two genuine identical purchases in one file both import. Nothing is saved until you confirm.",
    },
    {
      q: "Is FinTrack connected to my bank account?",
      a: "No. FinTrack never asks for your net banking login and cannot move money. It only reads the statement file you choose to upload.",
    },
  ];

  return (
    <PublicPage width="max-w-3xl">
      <JsonLd data={faqStructuredData(path, faqs)} />
      <JsonLd
        data={breadcrumbData([
          { name: "Bank statement import", path: "/bank-statement-import" },
          { name: page.bank, path },
        ])}
      />
      <Crumbs trail={[{ name: "Bank statement import", path: "/bank-statement-import" }, { name: page.bank }]} />
      <h1 className="mt-4 text-3xl font-semibold tracking-tight">Import your {page.bank} statement</h1>
      <p className="mt-2 max-w-[62ch] text-muted">
        Turn a {page.bank} statement into a budget: FinTrack reads the CSV or PDF, suggests a category for each row from how you sorted that merchant before, and shows where your money went by month and merchant.
      </p>

      <section aria-labelledby="reads" className="mt-10">
        <h2 id="reads" className="text-xl font-semibold">
          What FinTrack reads
        </h2>
        <ul className="mt-4 space-y-2 text-[0.95rem]">
          <li>
            <strong>CSV:</strong> FinTrack finds the columns by name, including {page.csvColumns}.
          </li>
          <li>
            <strong>PDF:</strong> {page.pdf} Statements must be the original text PDF from the bank, up to 30 pages and 4 MB, not a scan or a photo.
          </li>
        </ul>
      </section>

      <section aria-labelledby="steps" className="mt-10">
        <h2 id="steps" className="text-xl font-semibold">
          How to import it
        </h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-[0.95rem]">
          <li>Download a statement from {page.bank}&rsquo;s website or app as CSV or PDF. The PDF the bank emails you works too.</li>
          <li>In FinTrack, open Import and export and choose the account the statement is for.</li>
          <li>Choose the file. If it is a password-protected PDF, type its password.</li>
          <li>Review the rows: untick anything you do not want and fix categories.</li>
          <li>Choose Confirm and import, then check the closing balance matches your statement.</li>
        </ol>
        <p className="mt-4 text-sm">
          <Link href="/help/import-a-statement" className="text-primary hover:underline">
            Full help article on importing a statement
          </Link>
        </p>
      </section>

      <Faqs faqs={faqs} />
      <SignupBox heading={`See where your ${page.short} money goes`} body="Import a statement, set a monthly budget and get a warning before you go over. FinTrack is free to start." />
      <PillLinks
        heading="Other banks"
        links={BANK_PAGES.filter((b) => b.slug !== page.slug).map((b) => ({ href: `/bank-statement-import/${b.slug}`, label: b.bank }))}
      />
    </PublicPage>
  );
}
