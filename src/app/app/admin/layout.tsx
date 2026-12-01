import Link from "next/link";
import { requirePlatformOwner } from "@/server/admin-context";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requirePlatformOwner();
  return (
    <>
      <nav aria-label="Admin console" className="mb-6 flex flex-wrap gap-2">
        {[
          ["/app/admin", "Growth overview"],
          ["/app/admin/customers", "Customers and billing"],
          ["/app/admin/ai", "Finn usage"],
          ["/app/admin/social", "Social content"],
          ["/app/admin/support", "Support tickets"],
          ["/app/finn-review", "Finn review"],
          ["/app/admin/audit", "Audit log"],
        ].map(([href, label]) => (
          <Link key={href} href={href} className="inline-flex min-h-11 items-center rounded-full border border-line-strong bg-surface px-4 text-sm hover:border-primary">
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </>
  );
}
