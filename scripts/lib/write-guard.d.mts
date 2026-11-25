export const PRODUCTION_PROJECT_REFS: string[];
export function parseAllowList(raw: string | undefined): string[];
export function classifyTarget(url: string): { kind: "local" | "supabase" | "unknown"; ref?: string; host: string };
export function assertSafeWriteTarget(url: string | undefined, opts?: { env?: Record<string, string | undefined>; what?: string }): string;
