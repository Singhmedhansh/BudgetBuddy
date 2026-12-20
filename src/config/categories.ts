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
  // Added for people outside India and the US. The first 15 keep their order so saved choices still read the same.
  "Europe/Dublin", "Europe/Lisbon", "Europe/Madrid", "Europe/Paris", "Europe/Brussels", "Europe/Amsterdam", "Europe/Zurich",
  "Europe/Rome", "Europe/Vienna", "Europe/Copenhagen", "Europe/Oslo", "Europe/Stockholm", "Europe/Warsaw", "Europe/Helsinki",
  "Africa/Lagos", "Africa/Johannesburg", "Africa/Cairo", "Africa/Nairobi",
  "Asia/Riyadh", "Asia/Qatar", "Asia/Kuwait", "Asia/Bahrain", "Asia/Muscat", "Asia/Karachi", "Asia/Kathmandu", "Asia/Colombo",
  "Asia/Dhaka", "Asia/Bangkok", "Asia/Ho_Chi_Minh", "Asia/Jakarta", "Asia/Kuala_Lumpur", "Asia/Manila", "Asia/Hong_Kong",
  "Asia/Seoul", "Australia/Perth", "Australia/Brisbane", "Australia/Melbourne", "Pacific/Auckland",
  "America/Toronto", "America/Vancouver", "America/Mexico_City", "America/Sao_Paulo", "America/Argentina/Buenos_Aires",
];

const TIMEZONE_ALIASES: Record<string, string> = {
  "Asia/Calcutta": "Asia/Kolkata",
  "America/Detroit": "America/New_York",
  "America/Indiana/Indianapolis": "America/New_York",
  "America/Indianapolis": "America/New_York",
  "America/Boise": "America/Denver",
  "America/Juneau": "America/Anchorage",
  "Asia/Saigon": "Asia/Ho_Chi_Minh",
  "Asia/Katmandu": "Asia/Kathmandu",
  "Asia/Dacca": "Asia/Dhaka",
  "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
  "America/Montreal": "America/Toronto",
  "Australia/ACT": "Australia/Sydney",
  "Australia/Canberra": "Australia/Sydney",
  "Europe/Kiev": "Europe/Helsinki",
  "Etc/UTC": "UTC",
  "Etc/GMT": "UTC",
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
  { code: "NZD", label: "New Zealand dollar (NZD)" },
  { code: "CHF", label: "Swiss franc (CHF)" },
  { code: "SEK", label: "Swedish krona (SEK)" },
  { code: "NOK", label: "Norwegian krone (NOK)" },
  { code: "DKK", label: "Danish krone (DKK)" },
  { code: "PLN", label: "Polish zloty (PLN)" },
  { code: "JPY", label: "Japanese yen (JPY)" },
  { code: "KRW", label: "South Korean won (KRW)" },
  { code: "HKD", label: "Hong Kong dollar (HKD)" },
  { code: "MYR", label: "Malaysian ringgit (MYR)" },
  { code: "IDR", label: "Indonesian rupiah (IDR)" },
  { code: "THB", label: "Thai baht (THB)" },
  { code: "PHP", label: "Philippine peso (PHP)" },
  { code: "VND", label: "Vietnamese dong (VND)" },
  { code: "BDT", label: "Bangladeshi taka (BDT)" },
  { code: "LKR", label: "Sri Lankan rupee (LKR)" },
  { code: "NPR", label: "Nepalese rupee (NPR)" },
  { code: "PKR", label: "Pakistani rupee (PKR)" },
  { code: "SAR", label: "Saudi riyal (SAR)" },
  { code: "QAR", label: "Qatari riyal (QAR)" },
  { code: "KWD", label: "Kuwaiti dinar (KWD)" },
  { code: "OMR", label: "Omani rial (OMR)" },
  { code: "BHD", label: "Bahraini dinar (BHD)" },
  { code: "ZAR", label: "South African rand (ZAR)" },
  { code: "NGN", label: "Nigerian naira (NGN)" },
  { code: "KES", label: "Kenyan shilling (KES)" },
  { code: "EGP", label: "Egyptian pound (EGP)" },
  { code: "BRL", label: "Brazilian real (BRL)" },
  { code: "MXN", label: "Mexican peso (MXN)" },
  { code: "ARS", label: "Argentine peso (ARS)" },
];

/** The usual currency of each country FinTrack lists, used only to suggest one during set-up. */
export const COUNTRY_CURRENCY: Record<string, string> = {
  IN: "INR", US: "USD", GB: "GBP", AE: "AED", SG: "SGD", AU: "AUD", CA: "CAD", NZ: "NZD", CH: "CHF", SE: "SEK", NO: "NOK",
  DK: "DKK", PL: "PLN", JP: "JPY", KR: "KRW", HK: "HKD", MY: "MYR", ID: "IDR", TH: "THB", PH: "PHP", VN: "VND", BD: "BDT",
  LK: "LKR", NP: "NPR", PK: "PKR", SA: "SAR", QA: "QAR", KW: "KWD", OM: "OMR", BH: "BHD", ZA: "ZAR", NG: "NGN", KE: "KES",
  EG: "EGP", BR: "BRL", MX: "MXN", AR: "ARS",
  DE: "EUR", FR: "EUR", NL: "EUR", IE: "EUR", ES: "EUR", IT: "EUR", PT: "EUR", BE: "EUR", AT: "EUR", FI: "EUR",
};

/** The country a time zone most likely means, when the browser gives no region. Used only to suggest a country. */
export const TIMEZONE_COUNTRY: Record<string, string> = {
  "Asia/Kolkata": "IN", "Asia/Dubai": "AE", "Asia/Singapore": "SG", "Asia/Tokyo": "JP", "Europe/London": "GB", "Europe/Berlin": "DE",
  "America/New_York": "US", "America/Chicago": "US", "America/Denver": "US", "America/Phoenix": "US", "America/Los_Angeles": "US",
  "America/Anchorage": "US", "Pacific/Honolulu": "US", "Australia/Sydney": "AU", "Europe/Dublin": "IE", "Europe/Lisbon": "PT",
  "Europe/Madrid": "ES", "Europe/Paris": "FR", "Europe/Brussels": "BE", "Europe/Amsterdam": "NL", "Europe/Zurich": "CH",
  "Europe/Rome": "IT", "Europe/Vienna": "AT", "Europe/Copenhagen": "DK", "Europe/Oslo": "NO", "Europe/Stockholm": "SE",
  "Europe/Warsaw": "PL", "Europe/Helsinki": "FI", "Africa/Lagos": "NG", "Africa/Johannesburg": "ZA", "Africa/Cairo": "EG",
  "Africa/Nairobi": "KE", "Asia/Riyadh": "SA", "Asia/Qatar": "QA", "Asia/Kuwait": "KW", "Asia/Bahrain": "BH", "Asia/Muscat": "OM",
  "Asia/Karachi": "PK", "Asia/Kathmandu": "NP", "Asia/Colombo": "LK", "Asia/Dhaka": "BD", "Asia/Bangkok": "TH",
  "Asia/Ho_Chi_Minh": "VN", "Asia/Jakarta": "ID", "Asia/Kuala_Lumpur": "MY", "Asia/Manila": "PH", "Asia/Hong_Kong": "HK",
  "Asia/Seoul": "KR", "Australia/Perth": "AU", "Australia/Brisbane": "AU", "Australia/Melbourne": "AU", "Pacific/Auckland": "NZ",
  "America/Toronto": "CA", "America/Vancouver": "CA", "America/Mexico_City": "MX", "America/Sao_Paulo": "BR",
  "America/Argentina/Buenos_Aires": "AR",
};

/** The currency to suggest for a country, or null when FinTrack has no usual currency for it. */
export const currencyForCountry = (country: string | null | undefined): string | null =>
  (country && COUNTRY_CURRENCY[country.toUpperCase()]) || null;

/** Imports and Finn fall back to these two when no category is chosen, so they cannot be renamed or hidden. */
export const PROTECTED_CATEGORIES = ["Uncategorised", "Other income"] as const;
