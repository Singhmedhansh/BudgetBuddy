"use client";

import { useRouter } from "next/navigation";
import { Select, type SelectOption } from "@/components/ui/Select";

export function DashboardAccountSelect({ account, options }: { account: string; options: SelectOption[] }) {
  const router = useRouter();

  return (
    <div className="mt-6 grid w-full max-w-64 gap-1 text-sm sm:w-56">
      <label htmlFor="dashboard-account">Account</label>
      <Select
        id="dashboard-account"
        name="account"
        label="Account"
        value={account}
        options={options}
        onChange={(id) => router.push(id ? `/app?account=${encodeURIComponent(id)}` : "/app", { scroll: false })}
      />
    </div>
  );
}
