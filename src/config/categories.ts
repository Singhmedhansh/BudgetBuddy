/**
 * Starter categories by profile. Personalisation only changes what is suggested
 * during setup; every category can be added, renamed or archived later and no
 * feature is tied to a profile.
 */
export type Persona = "student" | "professional" | "household" | "other";

const INCOME = ["Salary", "Allowance", "Freelance", "Interest", "Other income"];

const EXPENSE: Record<Persona, string[]> = {
  student: ["Food", "Transport", "College", "Shopping", "Entertainment", "Subscriptions", "Health"],
  professional: ["Rent", "Groceries", "Dining", "Transport", "EMI and loans", "Subscriptions", "Utilities", "Shopping", "Health"],
  household: ["Groceries", "Rent", "Utilities", "Household", "Kids", "Healthcare", "Transport", "Dining", "Subscriptions"],
  other: ["Food", "Housing", "Transport", "Utilities", "Shopping", "Health", "Entertainment", "Subscriptions"],
};

export function starterCategories(persona: Persona): { name: string; kind: "expense" | "income" }[] {
  return [
    ...EXPENSE[persona].map((name) => ({ name, kind: "expense" as const })),
    ...INCOME.map((name) => ({ name, kind: "income" as const })),
  ];
}

export const COMMON_TIMEZONES = [
  "Asia/Kolkata", "Asia/Dubai", "Asia/Singapore", "Asia/Tokyo", "Europe/London", "Europe/Berlin",
  "America/New_York", "America/Chicago", "America/Denver", "America/Phoenix", "America/Los_Angeles",
  "America/Anchorage", "Pacific/Honolulu", "Australia/Sydney", "UTC",
];

const TIMEZONE_ALIASES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "America/Detroit": "America/New_York",
  "America/Indiana/Indianapolis": "America/New_York",
  "America/Indianapolis": "America/New_York",
  "America/Boise": "America/Denver",
  "America/Juneau": "America/Anchorage",
};

export function suggestedTimezone(timezone: string): string | undefined {
  const canonical = TIMEZONE_ALIASES[timezone] ?? timezone;
  return COMMON_TIMEZONES.includes(canonical) ? canonical : undefined;
}

export const CURRENCIES = [
  { code: "INR", label: "Indian rupee (INR)" },
  { code: "USD", label: "US dollar (USD)" },
  { code: "EUR", label: "Euro (EUR)" },
  { code: "GBP", label: "Pound sterling (GBP)" },
  { code: "AED", label: "UAE dirham (AED)" },
  { code: "SGD", label: "Singapore dollar (SGD)" },
  { code: "AUD", label: "Australian dollar (AUD)" },
  { code: "CAD", label: "Canadian dollar (CAD)" },
];

/** Imports and Finn fall back to these two when no category is chosen, so they cannot be renamed or hidden. */
export const PROTECTED_CATEGORIES = ["Uncategorised", "Other income"] as const;
