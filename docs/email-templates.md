# FinTrack email templates

## Signup emails

In Supabase Auth, the **Confirm sign up** template uses `supabase/templates/confirmation.html`. The FinTrack project uses a single branded confirmation email. The icon is embedded so the dashboard preview can render it before the public asset is deployed. The branded link passes Supabase's token hash to the existing FinTrack confirmation route. Hosted Supabase requires custom SMTP before the template editor accepts changes.

Once a signup token is verified, FinTrack schedules the welcome email through Resend. **View your dashboard** opens `/app` and **Try Finn** opens `/app/assistant`. The welcome email uses the same layout as statement import confirmations.

## Resend transactional email

The app sends the branded statement import confirmation through Resend using the HTML and plain-text versions in `src/server/import-email-template.ts`. The confirmation links to the specific import. Leave `RESEND_IMPORT_TEMPLATE_ID` unset to use this design. A configured ID selects a separately published Resend template.

The following billing drafts should use authenticated links and confirmed billing events.

| Email | Subject | Body | Button |
| --- | --- | --- | --- |
| Trial started | Your FinTrack One trial has started | You can now use FinTrack One. Open Billing to see when your trial ends, review upcoming charges, or manage your subscription. | View billing |
| Invoice available | Your FinTrack One invoice is ready | We received your FinTrack One payment. Sign in to view or download the invoice from Billing. | View invoices |
| Failed renewal | Please review your FinTrack One renewal | We couldn’t confirm your renewal payment. Sign in to check your payment status and review the options for your subscription. | Review billing |

## Brevo campaign draft

**Subject** — See where your money went this month  
**Preview text** — Import a statement and ask Finn for a spending summary.

Hi,

If you’ve ever looked at your balance and wondered where the money went, try starting with one month. Import a statement into FinTrack, review the transactions, then ask Finn what you spent on food, transport, or whichever category you want to understand.

**Open FinTrack** — https://getfintrack.online

You’re receiving this because you opted in to FinTrack updates. Use Brevo’s unsubscribe link in the campaign footer.

