import Link from "next/link";
import { BRAND } from "@/config/brand";

export default function NotFound() {
  return (
    <main className="grid flex-1 place-items-center bg-bg px-5 py-16 text-fg">
      <div className="max-w-sm rounded-2xl border border-line bg-surface p-8">
        <h1 className="font-display text-3xl">Page not found</h1>
        <p className="mt-3 text-sm text-muted">Check the address or return to the {BRAND.name} home page.</p>
        <Link href="/" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-fg">
          Go to home page
        </Link>
      </div>
    </main>
  );
}
