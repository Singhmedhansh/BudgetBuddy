const OWNER_EMAIL = "singhmedhansh07@gmail.com";

export function isPlatformOwner(user: { email?: string; email_confirmed_at?: string }): boolean {
  return Boolean(user.email_confirmed_at) && user.email?.trim().toLowerCase() === OWNER_EMAIL;
}
