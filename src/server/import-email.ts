import { BRAND } from "@/config/brand";
import { siteOrigin } from "@/config/site-origin";
import { sendEmail } from "@/server/email";
import { renderImportEmail } from "./import-email-template";

export function sendImportConfirmation(to: string, jobId: string) {
  const envelope = {
    to,
    subject: `Statement imported into ${BRAND.name}`,
    idempotencyKey: `statement-import/${jobId}`,
  };
  const templateId = process.env.RESEND_IMPORT_TEMPLATE_ID?.trim();
  if (templateId) return sendEmail({ ...envelope, template: { id: templateId } });

  const origin = siteOrigin();
  return sendEmail({
    ...envelope,
    ...renderImportEmail({
      name: BRAND.name,
      assistant: BRAND.assistantName,
      importUrl: new URL(`/app/import/${encodeURIComponent(jobId)}`, origin).href,
      helpUrl: new URL("/help", origin).href,
      iconUrl: new URL("/brand/finn-email-mark.png", origin).href,
    }),
  });
}
