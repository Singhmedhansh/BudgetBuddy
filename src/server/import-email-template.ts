/** Shared content for the sent email and the browser preview. */
export function renderImportEmail({ name, assistant, importUrl, helpUrl, iconUrl }: {
  name: string;
  assistant: string;
  importUrl: string;
  helpUrl: string;
  iconUrl: string;
}) {
  return renderFinTrackEmail({
    name, assistant, helpUrl, iconUrl,
    title: "Your statement is imported",
    preview: "Sign in to review your imported transactions.",
    body: `Your statement import is complete. Open ${name} to review the transactions added to your account.`,
    action: { label: "Review your import", url: importUrl },
    highlight: { title: `Try asking ${assistant}`, text: '"How much did I spend on groceries this month?"' },
    helpPrompt: "Need help with your import?",
  });
}

export function renderFinTrackEmail({ name, assistant, helpUrl, iconUrl, title, preview, body,
  action, highlight, helpPrompt = "Need help?",
}: {
  name: string;
  assistant: string;
  helpUrl: string;
  iconUrl: string;
  title: string;
  preview: string;
  body: string;
  action: { label: string; url: string };
  highlight?: { title: string; text: string; link?: { label: string; url: string } };
  helpPrompt?: string;
}) {
  const escape = (value: string) => value.replace(/[&<>"']/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!);
  return {
    text: [title, body, `${action.label}: ${action.url}`, highlight?.title, highlight?.text,
      highlight?.link && `${highlight.link.label}: ${highlight.link.url}`, `— ${assistant}`, `${helpPrompt} ${helpUrl}`].filter(Boolean).join("\n\n"),
    html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(title)}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Fraunces:wght@600&family=Hanken+Grotesk:wght@400;600;700&display=swap');
@media (max-width:480px) { .outer { padding:16px 10px !important; } .content { padding:30px 23px !important; } .headline { font-size:32px !important; } }
</style></head>
<body style="margin:0;background:#f7f7f2;color:#202923;font-family:'Hanken Grotesk',Arial,sans-serif;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escape(preview)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f7f7f2"><tr>
<td class="outer" align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:620px;border:1px solid #e4e8e2;border-radius:20px;overflow:hidden;">
<tr><td class="content" style="padding:38px 44px 38px;">
<table role="presentation" align="center" cellspacing="0" cellpadding="0"><tr>
<td style="padding-right:10px;"><img src="${escape(iconUrl)}" width="40" height="40" alt="" style="display:block;border-radius:12px;"></td>
<td style="font-family:'Fraunces',Georgia,serif;font-size:26px;font-weight:600;color:#0f2a20;">${escape(name)}</td>
</tr></table>
<h1 class="headline" style="margin:30px 0 12px;font-family:'Fraunces',Georgia,serif;font-size:38px;font-weight:600;line-height:1.14;color:#0f2a20;">${escape(title)}</h1>
<p style="margin:0;font-size:17px;line-height:1.65;color:#5f6c64;">${escape(body)}</p>
<table role="presentation" align="center" cellspacing="0" cellpadding="0" style="margin:28px auto;"><tr>
<td bgcolor="#245c48" style="border-radius:10px;"><a href="${escape(action.url)}" style="display:inline-block;padding:15px 24px;color:#ffffff;text-decoration:none;font-size:16px;font-weight:700;">${escape(action.label)}</a></td>
</tr></table>
${highlight ? `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f0f1ea" style="border:1px solid #e4e8e2;border-radius:12px;"><tr>
<td style="padding:16px 20px;font-size:15px;line-height:1.5;color:#5f6c64;"><strong style="color:#202923;">${escape(highlight.title)}</strong><br>${escape(highlight.text)}${highlight.link ? `<br><a href="${escape(highlight.link.url)}" style="color:#245c48;font-weight:700;">${escape(highlight.link.label)}</a>` : ""}</td>
</tr></table>` : ""}
<p style="margin:22px 0 0;color:#5f6c64;font-size:15px;">— ${escape(assistant)}</p>
</td></tr>
<tr><td align="center" bgcolor="#f0f1ea" style="padding:18px 24px;border-top:1px solid #e4e8e2;color:#5f6c64;font-size:14px;">${escape(helpPrompt)} <a href="${escape(helpUrl)}" style="color:#245c48;font-weight:700;">Visit the Help Centre</a></td></tr>
</table></td></tr></table>
</body></html>`,
  };
}
