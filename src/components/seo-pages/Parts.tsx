import Link from "next/link";
import { Inline } from "@/components/help/RichText";

/** Breadcrumb trail shown above a search landing page. */
export function Crumbs({ trail }: { trail: { name: string; path?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="text-sm text-muted">
      <ol className="flex flex-wrap items-center gap-1.5">
        {trail.map((t, i) => (
          <li key={t.name} className="flex items-center gap-1.5">
            {i > 0 ? <span aria-hidden>/</span> : null}
            {t.path ? (
              <Link href={t.path} className="hover:text-fg">
                {t.name}
              </Link>
            ) : (
              <span aria-current="page">{t.name}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function Faqs({ faqs, footnote }: { faqs: { q: string; a: string }[]; footnote?: string }) {
  return (
    <section aria-labelledby="faq" className="mt-12">
      <h2 id="faq" className="text-xl font-semibold">
        Questions
      </h2>
      <dl className="mt-4 space-y-5 text-[0.95rem] leading-relaxed">
        {faqs.map((f) => (
          <div key={f.q} className="max-w-[65ch]">
            <dt className="font-semibold">{f.q}</dt>
            <dd className="mt-1 text-muted">
              <Inline text={f.a} />
            </dd>
          </div>
        ))}
      </dl>
      {footnote ? <p className="mt-6 max-w-[65ch] text-xs text-muted">{footnote}</p> : null}
    </section>
  );
}

export function SignupBox({ heading, body }: { heading: string; body: string }) {
  return (
    <div className="mt-12 rounded-lg border border-line bg-sunken p-5">
      <p className="font-semibold">{heading}</p>
      <p className="mt-1 max-w-[60ch] text-sm text-muted">{body}</p>
      <Link href="/signup" className="mt-4 inline-block rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-fg hover:bg-primary-hover">
        Create a free account
      </Link>
    </div>
  );
}

export function PillLinks({ heading, links }: { heading: string; links: { href: string; label: string }[] }) {
  return (
    <section className="mt-12">
      <h2 className="font-semibold">{heading}</h2>
      <ul className="mt-3 flex flex-wrap gap-2 text-sm">
        {links.map((l) => (
          <li key={l.href}>
            <Link href={l.href} className="inline-block rounded-full border border-line px-3 py-1.5 hover:border-primary/50">
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
