# FinTrack Phase 4 release checks

Record the build SHA, environment, browser or device, and pass or fail for each check. Use disposable accounts and made-up records. Keep inbox contents, tokens, payment details, and statements out of screenshots and logs.

| Area | Acceptance check |
| --- | --- |
| Auth and email | Install the confirmation template from `supabase/templates/confirmation.html` in the test project. Sign up with a test inbox, follow the confirmation link, and sign in. Verify password recovery changes the password, the old password fails, and the recovery link cannot be reused. Follow a magic link with the intended redirect. Submit the contact form once and verify delivery. |
| Google | Complete OAuth with a test Google account and verify the expected FinTrack account and session after redirect. |
| Billing | For each supported test-mode provider, exercise trial or checkout, webhook entitlement changes, cancellation, invoice access, and valid and invalid promo codes. Check the Billing page agrees with the provider. |
| Paid features | Compare Free and One using the same synthetic ledger. Check forecast access, Finn chart access, and limits at and just above the advertised boundary. |
| Capture | Import unlocked and password-protected PDF fixtures and compare review rows with the statement. Verify duplicate import handling and that nothing posts before confirmation. Test a Finn attachment, voice input and photo capture on supported devices. Record any control that is unavailable as an open item. |
| Shared spaces and privacy | Invite a test user to a second space. Verify viewer and editor permissions, revoke access, and check that switching spaces isolates records. Test password change and deletion with disposable accounts, including the ownership blocker and sign-in behavior. |
| Budget rollover | Use a fixture spanning a month boundary in the profile timezone. Compare rollover on and off and check that overspending contributes zero carry. |
| Browsers and accessibility | Run Firefox and iPhone-sized WebKit coverage. Also use physical Android and iPhone devices for keyboard, touch, uploads, and microphone permissions. Check focus order, labels, contrast, and screen-reader announcements. |
| Monitoring | With Sentry enabled in staging, trigger a controlled terminal demo failure. Confirm the error named `Finn homepage demo unavailable` appears with the `/api/finn/try` route tag, contains no visitor input, and reaches the configured alert destination. Confirm a successful reply after provider fallback produces no terminal alert. |

The automated write suite requires both its direct Supabase target and the app target to be local or explicitly allow-listed as non-production. The guard rejects production even if allow-listed. For Firefox and WebKit, install the browser engines and run:

```powershell
npx playwright install firefox webkit
$env:E2E_BROWSER_MATRIX = "1"
npx playwright test --project=firefox-desktop --project=webkit-iphone
```

The public-demo Sentry issue alert must be configured and delivery verified in the monitoring project. A passing mocked route test covers event scheduling and payload, not delivery or notification routing.

## Verification on 1 December 2026

Local checkout: `002b113`. The public checks used `getfintrack.online`, whose deployed commit was unverified.

| Check | Result |
| --- | --- |
| Unit and database suite | 2,563 passed and 9 opt-in live AI tests skipped. Passing coverage includes auth callbacks and recovery, mocked billing, forecast access, quota rules, encrypted PDF parsing, import deduplication, shared roles, deletion, rollover calculations, and mocked Sentry reporting. |
| TypeScript and lint | TypeScript passed. Lint reported two unused-parameter warnings in the auth confirmation test and zero errors. |
| Public browser smoke | Homepage, signup and login rendered. Confirmed email and Google signup controls, plus Google sign-in, password recovery and magic-link controls on login. No forms submitted. |
| Production build | Unverified locally. Turbopack failed to start its CSS worker. The webpack retry encountered Google Fonts DNS and build-directory permission errors. |
| Authenticated browser suite | Blocked by the write guard. The checkout's app and test database settings both target production. |
| Firefox and iPhone-sized WebKit | Unverified. The Playwright browser CDN could not be resolved from the checkout environment. |
| Photo capture | The public homepage labels receipt photos “Coming soon.” Leave this acceptance check open. |

The next end-to-end run needs an isolated Supabase target and disposable identities. Use it to verify email delivery and link redemption, Google OAuth, test-mode billing, paid feature access, PDF import through confirmation, shared spaces and deletion, and month-boundary rollover. Physical phones, accessibility and Sentry alert delivery still need separate results.

### Live signed-in follow-up

- The signed-in Free account showed the FinTrack One forecast paywall and ₹149 monthly upgrade. The One-side entitlement and provider checkout remain open.
- With AI opt-in off, the encrypted HDFC fixture preview showed the expected ₹120.50 expense and ₹500.00 income. Confirming imported two rows. A second upload showed zero new rows and two already imported, both excluded.
- The QA savings account was opened at ₹0.00. After importing the earlier-dated November fixture in December, the account list showed ₹379.50. This conflicts with the new account form's explanation that earlier imports leave today's balance unchanged. Investigate before marking the opening-balance behavior verified.
- A budget named QA Rollover saved on the live account with carry-forward enabled and a ₹1,000 College limit. Carry from an actual eligible prior period and the overspending case remain open.
- The QA savings account, its two imported entries, and the QA budget remain available for follow-up.

### Opening-balance fix

An explicit zero was treated like an omitted opening balance, so the account was created without a balance start date. New accounts now record the start of the local day for any explicitly entered balance, including zero. A blank field uses the full transaction history. The fix needs deployment and a repeat of the encrypted PDF check against a newly created zero-balance account. The existing QA account was created before the fix.

### Additional launch verification

- Production health identified build `e3c71a6`. The opening-balance fix was still local.
- The unlocked synthetic statement showed the expected two amounts and excluded both prior imports. Finn also read that PDF as an attachment and correctly identified the ₹120.50 withdrawal and ₹500.00 deposit.
- Production checkout showed both providers. Selecting India showed Razorpay and INR prices. An invalid promo code was rejected. The checkout showed no provider test-mode banner, so no payment was started. Available FinTrack infrastructure showed a production Supabase project and recent production Vercel deployments, with no confirmed isolated payment-test environment.
- The India checkout choice said there was nothing to pay today while the summary disclosed a refundable Razorpay authorisation. The local copy now discloses the authorisation alongside the trial choice. Verify after deployment.
- Full local suite before the checkout copy edit: 2,565 passed and 9 opt-in live AI tests skipped.

### Release handoff

| Area | Verified | Pending sign-off |
| --- | --- | --- |
| Auth and email | Signed-in production session and automated confirmation, callback and reset coverage | End-to-end recovery, magic-link delivery and redemption, and contact delivery |
| Google | Production reached Google's sign-in page | Complete the provider flow and verify the FinTrack session |
| Billing and entitlements | Live India prices, invalid promo rejection and Free forecast gate. Automated provider and entitlement checks | Deploy checkout copy, then run valid promos, trial and checkout, webhooks, cancellation, invoices, One forecast/charts and quota checks in an isolated environment |
| Imports and Finn capture | Both PDF formats and deduplication live, plus a correct Finn attachment response. Local database regression proves historical imports remain in the ledger and leave an anchored zero balance alone | After release, recreate the zero-balance account and repeat the historical import. Exercise actual voice capture. Receipt photo capture is still listed as coming soon. |
| Shared spaces and privacy | Database suite passed for invitations, roles and access isolation | Browser checks with two disposable identities, including revocation, password change and deletion |
| Budget rollover | Live budget saved. Automated application check spans midnight in Asia/Kolkata and covers carry on, off, first month and prior overspend. | Repeat in a browser against a fixture with a prior eligible period |
| Browsers and accessibility | Budgets, Import and export, Finn and Checkout had zero page-level horizontal overflow at a 390 CSS-pixel browser width override | Firefox, WebKit, real Android and iPhone, and keyboard/screen-reader accessibility |
| Monitoring | Mocked Finn demo alert checks passed | Verify Sentry event and notification delivery in a configured test environment |

Production deployment remains with Claude Code. The connected Supabase account exposes the production FinTrack project and a separate unrelated project. The latter was not used for FinTrack testing. No isolated FinTrack project or provider sandbox was confirmed.

### Owner update

- Email: the owner confirmed that FinTrack emails are being delivered to their inbox. Which flows were exercised (signup, recovery, magic link, contact) and whether each link was redeemed has not been recorded.
- Payments: the owner will test these. Pending.
