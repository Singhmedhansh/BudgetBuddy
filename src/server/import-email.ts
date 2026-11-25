import { BRAND } from "@/config/brand";
import { siteOrigin } from "@/config/site-origin";
import { sendEmail } from "@/server/email";

export function sendImportConfirmation(to: string, jobId: string) {
  const url = new URL(`/app/import/${encodeURIComponent(jobId)}`, siteOrigin());
  const href = url.href.replaceAll("&", "&amp;").replaceAll('"', "&quot;");
  const message = "Your statement import is complete. Sign in to review the result.";
  return sendEmail({
    to,
    subject: `Statement imported into ${BRAND.name}`,
    text: `${message}\n\n${url.href}`,
    html: `<p>${message}</p><p><a href="${href}">Review your import</a></p>`,
    idempotencyKey: `statement-import/${jobId}`,
  });
}
