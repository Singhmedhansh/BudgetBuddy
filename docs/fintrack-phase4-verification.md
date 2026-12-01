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
