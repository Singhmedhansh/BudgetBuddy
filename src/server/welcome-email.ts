import { BRAND } from "@/config/brand";
import { siteOrigin } from "@/config/site-origin";
import { sendEmail } from "./email";
import { renderFinTrackEmail } from "./import-email-template";

export function renderWelcomeEmail(origin: string) {
  return renderFinTrackEmail({
    name: BRAND.name,
    assistant: BRAND.assistantName,
    helpUrl: new URL("/help", origin).href,
    iconUrl: new URL("/brand/finn-email-mark.png", origin).href,
    title: `Welcome to ${BRAND.name}`,
    preview: "Open your dashboard and try your first question with Finn.",
    body: "See your spending, accounts, budgets, and goals in one dashboard. Start by adding a transaction or importing a statement, then ask Finn to help you make sense of it.",
    action: { label: "View your dashboard", url: new URL("/app", origin).href },
    highlight: {
      title: "Meet Finn, your money assistant",
      text: "Try asking: “Where did most of my money go this month?” If you’re just getting started, ask Finn to help you plan a budget.",
      link: { label: "Try Finn", url: new URL("/app/assistant", origin).href },
    },
  });
}

export function sendWelcomeEmail(to: string, userId: string) {
  return sendEmail({
    to,
    subject: `Welcome to ${BRAND.name} — meet ${BRAND.assistantName}`,
    idempotencyKey: `signup-welcome/${userId}`,
    ...renderWelcomeEmail(siteOrigin()),
  });
}
