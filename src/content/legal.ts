import { AI_ALLOWANCE, AUTH_CHARGE_INR, PLANS, TRIAL_DAYS, formatPrice, planName, priceFor } from "@/config/plans";
import { BRAND } from "@/config/brand";
import type { Block } from "./help/articles";

const ONE = PLANS.find((x) => x.id === "pro")!;
const oneYearlyUsd = formatPrice(priceFor(ONE, "year", "USD")!);
const oneMonthlyInr = formatPrice(priceFor(ONE, "month")!);
const oneMonthlyUsd = formatPrice(priceFor(ONE, "month", "USD")!);
const oneYearlyInr = formatPrice(priceFor(ONE, "year")!);
const FINN = BRAND.assistantName;
const FREE_AI = AI_ALLOWANCE.free;
const ONE_AI = AI_ALLOWANCE.pro;

/**
 * Policy text for the product exactly as it is built today. Every statement here must be true of the code: when a
 * feature changes what is collected, stored, sent or charged, update this file in the same change. Prices, the trial and
 * Finn's allowances are read from the plan configuration so the policies cannot disagree with what is offered.
 */
export const LEGAL_UPDATED = "30 December 2026";

export interface LegalDoc {
  slug: string;
  title: string;
  summary: string;
  sections: { heading: string; blocks: Block[] }[];
}

const p = (text: string): Block => ({ t: "p", text });
const list = (...items: string[]): Block => ({ t: "list", items });
const note = (text: string): Block => ({ t: "note", text });

export const LEGAL_DOCS: LegalDoc[] = [
  {
    slug: "privacy",
    title: "Privacy Policy",
    summary: "Exactly what FinTrack collects, where it is stored, who processes it, what Finn sends to AI providers, and how to export or delete it.",
    sections: [
      {
        heading: "The short version",
        blocks: [
          list(
            "You decide what goes into FinTrack. It never connects to your bank, never asks for your bank password and never sees your card number.",
            "Your records live in a database in Mumbai, India, behind access rules enforced by the database itself, so no other user can read them.",
            `When you ask ${FINN} about your own money, only the figures that question needs, with the names you gave things in your records (for example your accounts, categories, merchants, bills and goals), are sent to an AI provider to write the answer. Your own name, email, phone number, password and payment details are never sent.`,
            "We do not sell your data or run ads. When enabled, PostHog receives a pseudonymous identifier and a small set of product milestone events from our servers, and, only if you allow analytics, which pages you open in your browser.",
            "You can download everything or delete your account yourself, at any time, on any plan, from Settings, Data and privacy.",
          ),
        ],
      },
      {
        heading: "What we collect",
        blocks: [
          p("We collect these categories of data:"),
          list(
            "Account details: your name, email address and, if you sign in with a password, a password (stored by our authentication provider as a one-way hash, never in readable form). If you sign in with Google we receive your name, email address and the fact that Google verified it, nothing else.",
            "Optional profile details: a profile photo, a phone number (only if you link WhatsApp), your country, currency, timezone and number and date format. Other members of a shared space see your display name only, never your photo or phone number.",
            "Financial records you enter or import: accounts and their balances, transactions, categories, budgets, savings goals, bills, subscriptions, expected income, loans and notes. You choose what to record.",
            `Your conversations with ${FINN}: the messages you send and its replies, saved in your account so you can return to them. You can delete any conversation.`,
            "Files you upload: receipts attached to transactions, your profile photo, and files attached to a support request. They are kept in private storage.",
            "Billing records, if you subscribe: the plan, the payment provider's subscription and payment references, the amount, currency, date and status, and invoice details. Never your card number, UPI PIN or bank login.",
            "Support messages you send us, and the Yes/No feedback you give on help articles.",
            "Activity days and sign-up source: after you finish setting up, we note each day you open the app (the date only, not what you looked at or did). If you signed up through a link in one of our social posts, we note which post. We use both only to count active users and sign-ups. The dates are deleted with your data; the post reference stays with your login until the login is deleted.",
            "Product milestones: sign-up confirmation, setup completion, account creation, transaction recording and statement import. These events use a pseudonymous identifier and do not include your financial records or the text you entered.",
            "Technical records: the essential cookies listed in the Cookie Policy, and standard server logs (time, page requested, response code, approximate network address) kept by our hosting provider for security and troubleshooting.",
            `Usage counters for ${FINN}: for each message, when it was sent, which AI provider and model answered, how many tokens it used and how long it took. These counters do not contain the text of your messages; they exist to enforce fair-use limits and to find faults.`,
          ),
        ],
      },
      {
        heading: "Bank statements and their passwords",
        blocks: [
          p("When you import a statement in Import and export:"),
          list(
            "A CSV file is read on our servers. If you leave the AI option ticked, only the transaction descriptions (never the amounts or balances) are sent to an AI provider to suggest categories.",
            "A PDF statement's text is sent to an AI provider to list the transactions, because bank PDFs have no standard layout. Every date, amount and description it returns is checked against your file, and anything not found in the file is dropped.",
            "If the PDF is password protected, the password you type is used only to open the file in memory for that one import. It is not saved, not logged, not shown again and not sent to any AI provider.",
            "The closing balance printed on the statement is read by our own code, not by an AI, so it can be compared with your account in FinTrack.",
            "Nothing from the file is added to your records until you review the rows and confirm. The uploaded file itself is not kept after it has been read. The rows read from it (date, description and amount) are saved in your account as an import record so you can review and confirm them, and they stay there, with the rest of your records, until you delete your account.",
          ),
        ],
      },
      {
        heading: "Why we use it",
        blocks: [
          list(
            "To provide the service you asked for: sign you in, calculate balances, budgets, forecasts and reports, and show them only to you and the people you share a space with. This is the basis for almost everything we process.",
            `To run ${FINN}: to understand what you typed, work out the answer from your records, and write it in plain words.`,
            "To keep the service and your account secure: detect abuse, enforce rate limits, investigate faults and protect against fraud.",
            "To bill you and keep the accounting records the law requires, if you subscribe.",
            "To answer support requests and tell you about changes that affect your account or these policies.",
          ),
          p("We do not use your financial records for advertising, we do not build marketing profiles from them, and we do not use them to train AI models."),
        ],
      },
      {
        heading: "Who processes your data for us",
        blocks: [
          p("We use a small number of service providers. Each processes data only to provide its service to us:"),
          list(
            "Supabase: database, sign-in and private file storage. Your records are stored in its Mumbai, India (ap-south-1) region.",
            "Vercel: hosts the website and the servers that run FinTrack.",
            "PostHog: when enabled, processes pseudonymous milestone events to measure how people set up and use FinTrack and, only if you allow analytics, the pages you open and the features you use in your browser, with every address cut to its path. It receives no bank statements, amounts, merchant names, Finn messages, email addresses or screen recordings from this integration.",
            "Sentry: receives a report when FinTrack itself breaks (the kind of error, the page it happened on and the build). Reports are stripped of amounts, descriptions, statement text, names, emails, cookies and IP addresses before they leave our servers, and are only sent when error monitoring is switched on.",
            "Dodo Payments (in India and elsewhere, as the seller of record), Razorpay (customers in India) and PayPal (customers elsewhere): take payments for FinTrack One. Card, UPI and bank details go straight to them and never reach FinTrack. Dodo Payments receives your email address and the plan you buy.",
            `AI providers used by ${FINN} and the statement reader, listed in the next section.`,
            "Meta (WhatsApp), only if you choose to link WhatsApp to talk to Finn: messages you send there pass through WhatsApp as they would for any chat.",
          ),
          p("We do not sell or rent personal data, and we do not share it with anyone else except where the law requires it (for example a valid order from a court or authority), and then only what is required."),
        ],
      },
      {
        heading: `${FINN} and the AI providers it uses`,
        blocks: [
          p(`${FINN} is built so that numbers come from your records and words come from the model. Every amount it states about your money is checked against figures our code calculated before you see it; if it cannot be checked, it is not shown.`),
          list(
            "Recording a spend in plain words (\"400 on food\") is understood by our own code and does not go to any AI provider.",
            `For a question about your own money, ${FINN} sends the provider only the figures that question needs (for example totals by category this month, upcoming bills or progress on a goal), the names you gave to those things (accounts, categories, merchants, bills, goals, and the name of your space), and the last few messages of the conversation. Your own name, email, phone number, password and payment details are never sent.`,
            "Questions about your own money go to Groq, Google (the Gemini API) or Cloudflare (Workers AI), whichever is available.",
            "A question with nothing about you in it (\"what is a SIP?\") is sent with none of your records, to the same three providers.",
            "A file you attach to a question is read for that question only and is not stored.",
            "Answers to general questions, never ones about you, are kept for seven days under a code made from the question, so the same question from someone else can be answered without asking a provider again.",
            `On the home page, visitors without an account can send ${FINN} two messages. These are treated as general questions, are not saved, and if the visitor then creates an account they count towards that account's allowance.`,
            "To stop abuse of the free home-page demo, and to stop a runaway loop from filling a ledger, we keep short-lived counters. Each is a one-way scrambled code (not your address, cookie or user id) with a count, and is deleted after at most 35 days.",
          ),
          note(`Google's free Gemini API service, which can receive the figures a question about your own money needs when the other providers are busy, may use what it is sent to improve Google's products. If you prefer that none of your figures reach these services, do not ask ${FINN} about your own records: every other part of FinTrack works without it.`),
        ],
      },
      {
        heading: "Where your data is stored",
        blocks: [
          p("Your account and financial records are stored in India, in our database provider's Mumbai region. Some providers we use, including the AI providers, Dodo Payments and PayPal, may process the specific data sent to them in other countries, under their own security and privacy commitments. We send each one only what it needs for its task."),
        ],
      },
      {
        heading: "How long we keep it",
        blocks: [
          list(
            "Your records and conversations: while your account is open. Delete a conversation and it is gone from your account immediately.",
            "Your ledger is append-only while your account is active: a mistake is corrected by a reversal rather than erased, so your history and reports stay accurate.",
            "When you delete your account, your profile, spaces you own (with all their accounts, transactions, budgets, goals, bills and files), support messages and AI usage history are permanently deleted. Records you added to a space someone else owns stay in that space, because they are part of its shared ledger.",
            "Billing and invoice records: kept for as long as tax and accounting law requires, even after your account is deleted.",
            "Cached answers to general questions: seven days.",
            "Server logs held by our hosting provider: kept for a limited period for security, then deleted by the provider.",
          ),
        ],
      },
      {
        heading: "Your rights and choices",
        blocks: [
          p("You can do the most important things yourself, at any time and on any plan:"),
          list(
            "Download all your data as JSON, or your transactions as CSV, from Settings, Data and privacy, or Import and export.",
            "Correct your details in Settings, and correct any record by editing or reversing it.",
            "Delete your account and data from Settings, Data and privacy.",
            `Stop using ${FINN} at any time; the rest of FinTrack works without it.`,
          ),
          p("Under India's Digital Personal Data Protection Act, 2023 and other laws that may apply to you, you may also ask us to confirm what we hold about you, correct or erase it, or nominate someone to exercise your rights if you are unable to. Write to us through [Contact us](/contact) and choose Account; we will reply from the address we have on file and may ask you to confirm the request from your account."),
        ],
      },
      {
        heading: "Security",
        blocks: [
          list(
            "Access rules live in the database (row-level security), so a request can only read rows your account is allowed to see, whatever any screen asks for.",
            "All traffic is encrypted in transit (HTTPS). Passwords are hashed by our authentication provider. Password-reset links work once and expire after an hour.",
            "Files are kept in private storage and are only readable by members of the space they belong to.",
            "Payments run on the payment provider's own checkout. FinTrack decides your plan only after the provider confirms a payment on our servers, never from your browser.",
          ),
          p("No online service can promise perfect security, and we do not claim any certification. If you find a vulnerability, tell us privately through [Contact us](/contact). More detail: [Security and privacy](/security)."),
        ],
      },
      {
        heading: "Children",
        blocks: [p("FinTrack is meant for people who can enter a contract where they live (18 in India). We do not knowingly collect data from children. If you believe a child has created an account, contact us and we will delete it.")],
      },
      {
        heading: "Changes to this policy",
        blocks: [p("When we change what we collect or who processes it, we update this page and its date first. If a change materially affects how your existing data is used, we will tell you in the app or by email before it takes effect.")],
      },
      {
        heading: "Contact and grievances",
        blocks: [
          p("For any question, request or complaint about your data, use [Contact us](/contact) and choose Account. You will receive a reference number."),
          p("Grievance Officer: Medhansh Pratap Singh, Founder and Grievance Officer. Email: [mailfintrack@gmail.com](mailto:mailfintrack@gmail.com). Put \"Grievance\" in the subject line so it is picked up first."),
          p("We acknowledge a grievance within 24 hours and resolve it within 15 days. If you are not satisfied with our answer you may also complain to the data protection authority where you live, including the Data Protection Board of India."),
        ],
      },
    ],
  },
  {
    slug: "terms",
    title: "Terms and Conditions",
    summary: "The agreement between you and FinTrack: what the service does, your responsibilities, plans and payment, Finn, liability and how disputes are handled.",
    sections: [
      {
        heading: "About these terms",
        blocks: [
          p(`These terms apply when you create a ${BRAND.name} account or use the website, the app or ${FINN}. By creating an account you agree to them, to the [Privacy Policy](/legal/privacy) and, if you subscribe, to [Pricing and billing](/legal/billing) and the [Refund policy](/legal/refunds). If you do not agree, do not use the service.`),
        ],
      },
      {
        heading: "What FinTrack is, and is not",
        blocks: [
          list(
            "FinTrack is a personal finance ledger: you record or import your accounts and transactions, and it calculates balances, budgets, bills, goals, forecasts and reports from them.",
            `${FINN} is an assistant inside FinTrack that records spending from plain words, answers questions from your own records and explains money topics in general terms.`,
            "FinTrack does not connect to your bank, hold your money, make payments or move money, and it is not a bank, payment service, lender, broker or registered adviser.",
            "Nothing in FinTrack is financial, investment, tax or legal advice. See the [Financial disclaimer](/legal/disclaimer).",
          ),
        ],
      },
      {
        heading: "Your account",
        blocks: [
          list(
            "You must be at least 18, or the age of majority where you live, and able to enter a binding contract.",
            "Give accurate details and keep your password private. You are responsible for what happens under your account; tell us straight away if you think someone else has used it.",
            "One person per account. In a shared space, the owner decides who joins and with what role, and is responsible for the people they invite.",
          ),
        ],
      },
      {
        heading: "Acceptable use",
        blocks: [
          p("You agree not to:"),
          list(
            "Use FinTrack for anything unlawful, including recording or hiding the proceeds of crime.",
            "Try to read another person's data, probe or overload the service, get around its limits (including Finn's allowances), or reverse-engineer it beyond what the law allows.",
            `Use ${FINN} to produce harmful, abusive or misleading content, or try to make it ignore its rules.`,
            "Upload malicious files, or files you have no right to share.",
            "Resell, scrape or automate access to the service without our written permission.",
          ),
          p("We may limit, suspend or close an account that breaks these rules, and where the breach is serious we may do so without notice."),
        ],
      },
      {
        heading: "Your data",
        blocks: [
          p("You own the records you put into FinTrack. You give us permission to store, process and display them only as needed to provide the service to you and the people you share a space with, as described in the Privacy Policy. You can export or delete them at any time."),
          p("You are responsible for the accuracy of what you record. Balances and reports are only as complete as the records behind them."),
        ],
      },
      {
        heading: FINN,
        blocks: [
          list(
            `On ${planName("free")}, ${FINN} answers ${FREE_AI.questionsPerWindow} messages in any ${FREE_AI.windowHours} hours (up to ${FREE_AI.questionsPerDay} a day). On ${planName("pro")} it answers ${ONE_AI.questionsPerWindow} every ${ONE_AI.windowHours} hours (up to ${ONE_AI.questionsPerDay} a day). Recording a spend in plain words never counts. These allowances keep the service free to run and may be adjusted with notice.`,
            `${FINN} asks before it changes your records, except for quick records you have told it to save without asking in its settings. Every entry it adds can be undone.`,
            `${FINN}'s explanations are general guidance and education. Check anything important before acting on it, and speak to a qualified professional for decisions about investments, tax or borrowing.`,
          ),
        ],
      },
      {
        heading: "Plans and payment",
        blocks: [
          p(`${planName("free")} costs nothing and has no time limit. ${planName("pro")} costs ${oneMonthlyInr} a month or ${oneYearlyInr} a year in India (${oneMonthlyUsd} or ${oneYearlyUsd} elsewhere). First-time subscribers can start with a ${TRIAL_DAYS}-day free trial or pay straight away. Subscriptions renew automatically until cancelled. The full terms, including the trial, renewal, cancellation and promotion codes, are in [Pricing and billing](/legal/billing); refunds are in the [Refund policy](/legal/refunds).`),
        ],
      },
      {
        heading: "Availability and changes to the service",
        blocks: [
          p("We work to keep FinTrack available and correct, but we cannot promise it will always be uninterrupted or free of errors, and some features depend on third parties (such as AI providers) that may be unavailable at times. We may add, change or remove features. If a change materially reduces what you have paid for, we will tell you in advance and you may cancel."),
        ],
      },
      {
        heading: "Ending your account",
        blocks: [
          p("You can delete your account at any time from Settings, Data and privacy. Deleting an account cancels its subscription's future renewals. We may close an account that breaks these terms. Sections about liability, disputes and your data survive the end of the agreement."),
        ],
      },
      {
        heading: "Liability",
        blocks: [
          list(
            "FinTrack is provided as it is and as available. To the extent the law allows, we do not give warranties that it will meet every need or that every calculation from incomplete records will match your bank.",
            "We are not liable for decisions you make using FinTrack or Finn, for losses caused by records that are incomplete or wrong, or for indirect or consequential losses such as lost profits or opportunities.",
            "Our total liability to you for any claim is limited to the amount you paid us in the twelve months before the claim, or ₹1,000 if you paid nothing.",
            "Nothing in these terms limits liability that cannot be limited by law, including for fraud, or your rights as a consumer.",
          ),
        ],
      },
      {
        heading: "Governing law and disputes",
        blocks: [
          p("These terms are governed by the laws of India. If something goes wrong, contact us first through [Contact us](/contact): most problems are resolved quickly that way. If a dispute cannot be resolved within 30 days, it may be taken to the courts of India with jurisdiction, and you keep any right to approach a consumer forum."),
        ],
      },
      {
        heading: "Changes to these terms",
        blocks: [p("We may update these terms as the product changes. We update the date at the top first, and for changes that materially affect you we give notice in the app or by email at least 14 days before they apply. Continuing to use FinTrack after that means you accept the new terms; if you do not, you may delete your account.")],
      },
      { heading: "Contact", blocks: [p("Questions about these terms: [Contact us](/contact). You will receive a reference number for every request.")] },
    ],
  },
  {
    slug: "refunds",
    title: "Refund Policy",
    summary: "When FinTrack One is refunded, when it is not, and how to ask: free trials, cancellations, duplicate charges and unrecognised payments.",
    sections: [
      {
        heading: "In short",
        blocks: [
          list(
            `Cancel during the ${TRIAL_DAYS}-day free trial and you are never charged.`,
            "Cancel after a charge and you keep FinTrack One until the end of the period you paid for; it simply does not renew.",
            "Charged twice, charged after you cancelled, or charged by mistake? We refund it in full once verified.",
            "Where consumer law gives you a stronger right, that right applies.",
          ),
        ],
      },
      {
        heading: "The free plan and the free trial",
        blocks: [
          p(`${planName("free")} costs nothing, so there is nothing to refund. The ${planName("pro")} trial costs nothing either: cancel in Settings, Plan and billing before it ends and no charge is made.`),
          p(`If you pay through Razorpay in India, starting a free trial means Razorpay takes a ₹${AUTH_CHARGE_INR} authorisation to set up card or UPI autopay and refunds it automatically. It is not a purchase and it is not kept. PayPal takes none.`),
        ],
      },
      {
        heading: "After a charge",
        blocks: [
          list(
            "Renewal charges are for the coming month or year. Cancelling stops the next renewal; it does not refund the period that has already started, and you keep full access until it ends.",
            "If a fault on our side stopped you using FinTrack One for a significant part of a paid period, tell us and we will refund or extend that period.",
          ),
        ],
      },
      {
        heading: "Charges we always refund",
        blocks: [list("A duplicate charge for the same period.", "A charge made after you cancelled.", "A charge for the wrong amount or currency.", "A payment you did not authorise, after we have checked it with the payment provider.")],
      },
      {
        heading: "How to ask for a refund",
        blocks: [
          { t: "steps", items: ["Open [Contact us](/contact) and choose Billing.", "Tell us the date and amount of the charge and, if you have it, the invoice number from Settings, Plan and billing.", "You get a reference number straight away, and we confirm the outcome as soon as we have checked the charge with the payment provider."] },
          p("Refunds go back to the original payment method through Dodo Payments, Razorpay or PayPal. Once issued, Razorpay and Dodo Payments refunds usually reach you in 5 to 10 working days and PayPal refunds in up to 5 working days, depending on your bank."),
        ],
      },
    ],
  },
  {
    slug: "cookies",
    title: "Cookie Policy",
    summary: "Every cookie and browser storage item FinTrack sets, what each one does and how long it lasts. No advertising cookies, and analytics only if you allow it.",
    sections: [
      {
        heading: "Our approach",
        blocks: [p("FinTrack sets only what it needs to work and to remember a few choices you make. There are no advertising cookies. Analytics cookies are set only if you choose Allow when asked, and you can change your answer at any time from Cookie settings at the foot of every page. The payment providers' checkout windows (Razorpay, PayPal) set their own cookies while you are paying, under their own policies.")],
      },
      {
        heading: "Cookies",
        blocks: [
          list(
            "sb-budgetbuddy-auth-token (essential): keeps you signed in. It lasts until you log out or your session expires.",
            "bb-recovery (essential, 15 minutes): set only after you open a valid password-reset link, so that only that session can set a new password.",
            "bb-space (essential, 1 year): remembers which of your spaces (for example personal or household) you last opened.",
            "bb-last-provider (convenience, 180 days): remembers whether you last signed in with email or Google on this device, to show a hint on the login page. It stores no email address.",
            "bb-finn-try (essential for the home page demo, 30 days): a signed counter of the two messages a visitor can send Finn without an account, so they can be counted towards an account created afterwards. It holds only the count.",
            "ft_analytics (essential, 180 days): remembers whether you allowed analytics, so you are asked only once.",
            "ph_…_posthog (analytics, 1 year, only if you allow analytics): a random visitor id PostHog uses to count visits and page views. A copy is kept in this site's local storage.",
          ),
        ],
      },
      {
        heading: "Browser storage",
        blocks: [list("bb-theme (local storage): your light, dark or device theme choice.", "bb-nav-last (session storage): the last page you opened in the app, used for the Back button. Cleared when you close the tab.")],
      },
      {
        heading: "Your choices",
        blocks: [p("Essential cookies are needed for sign-in and security, so they cannot be switched off while you use the app. You can clear cookies and storage in your browser at any time: you will be signed out and your theme resets. If we ever add optional cookies, we will ask for your consent first and list them here.")],
      },
    ],
  },
  {
    slug: "billing",
    title: "Pricing and Billing",
    summary: "FinTrack Free and FinTrack One: prices in INR and USD, the optional free trial, paying straight away, renewal, cancellation and promotion codes.",
    sections: [
      {
        heading: "Plans and prices",
        blocks: [
          list(
            `${planName("free")}: ₹0, with no time limit and no card needed. Accounts, transactions, budgets, goals, bills, CSV and PDF import, exports and ${FINN} (${FREE_AI.questionsPerWindow} messages every ${FREE_AI.windowHours} hours).`,
            `${planName("pro")}: ${oneMonthlyInr} a month or ${oneYearlyInr} a year in India; ${oneMonthlyUsd} a month or ${oneYearlyUsd} a year elsewhere. Adds forecasting and what-if scenarios, ${FINN} with ${ONE_AI.questionsPerWindow} messages every ${ONE_AI.windowHours} hours (up to ${ONE_AI.questionsPerDay} a day), and charts in ${FINN}'s answers.`,
          ),
          p("The exact amount and currency are always shown before you confirm a payment."),
        ],
      },
      {
        heading: "Start with a free trial, or pay now",
        blocks: [
          p("If you have never subscribed before, checkout offers you a choice:"),
          list(
            `Free trial: ${TRIAL_DAYS} days of ${planName("pro")} with nothing charged today. You add a payment method so the plan can continue; on day ${TRIAL_DAYS} the price of the plan you chose is charged automatically, unless you cancel first.`,
            `Start now: pay the first month or year today and ${planName("pro")} is active straight away.`,
          ),
          p("The trial is once per person. If you have subscribed before, checkout goes straight to paying."),
        ],
      },
      {
        heading: "Renewal and cancellation",
        blocks: [
          list(
            "Subscriptions renew automatically at the end of each month or year, at the price shown when you subscribed, until you cancel.",
            "Cancel any time in Settings, Plan and billing. Cancelling during a trial means you are never charged. Cancelling after a charge stops the next renewal, and you keep access until the end of the period you paid for.",
            "If a renewal payment fails, we and the payment provider will retry for a short time; if it keeps failing, your account returns to the free plan with all your data intact.",
            "If we ever change the price, existing subscribers are told at least 30 days in advance and can cancel before the new price applies.",
          ),
        ],
      },
      {
        heading: "How payment works",
        blocks: [
          list(
            "Customers in India pay in INR by UPI or card, through Dodo Payments or Razorpay. Customers elsewhere pay in USD by card through Dodo Payments, or through PayPal. When you pay through Dodo Payments, Dodo is the seller of record: the price shown includes any tax, and Dodo's name may appear on your statement.",
            "You pay on the provider's own secure checkout. Card, UPI and bank details never reach FinTrack.",
            `If you pay through Razorpay in India, starting a free trial shows a ₹${AUTH_CHARGE_INR} authorisation to set up autopay, which is refunded automatically. It is not a purchase.`,
            `Your plan changes only after our servers confirm the payment with the provider. Every payment gets an invoice in Settings, Plan and billing that you can print or save as a PDF.`,
          ),
        ],
      },
      {
        heading: "Promotion codes",
        blocks: [
          list(
            "A promotion code can give a longer free trial. It applies to new subscribers only, once per person, and only to the plans and dates stated with it.",
            "Codes have no cash value, cannot be combined, and must be entered at checkout. We may withdraw a code that is being misused.",
          ),
        ],
      },
      {
        heading: "Always free, on every plan",
        blocks: [p("Exporting your data, deleting your account, security controls and recording spending with Finn are never behind a paywall.")],
      },
    ],
  },
  {
    slug: "disclaimer",
    title: "Financial Disclaimer",
    summary: "What FinTrack and Finn are and are not: tools for tracking and planning, not investment, tax or legal advice, and not a SEBI-registered adviser.",
    sections: [
      {
        heading: "Not financial advice",
        blocks: [
          p("FinTrack helps you record, organise and understand your own money. It does not provide investment, tax, legal, insurance or credit advice, and nothing in it is a recommendation to buy, sell or hold anything. For decisions about your situation, speak to a qualified professional."),
        ],
      },
      {
        heading: `About ${FINN}`,
        blocks: [
          list(
            `${FINN} gives general guidance and education: budgeting, saving, managing debt, planning for goals and how financial products work.`,
            `${FINN} is not a SEBI-registered investment adviser or research analyst. It does not recommend specific stocks, mutual funds, insurance policies or other products, and it does not predict markets.`,
            "Calculations such as EMIs, SIP growth or savings plans are worked out by code from the figures and assumptions shown. Returns used in projections are assumptions, not promises.",
            `For tax filing, large borrowing or investment decisions, ${FINN} will suggest you speak to a qualified professional, and you should.`,
          ),
        ],
      },
      {
        heading: "Your numbers come from your records",
        blocks: [
          p("Balances, totals and reports are calculated from the records you enter or import. FinTrack is not connected to your bank, so its figures can differ from your bank or card until everything is recorded. When you import a statement that prints a closing balance, FinTrack shows you any difference and lets you match it. Do not rely on FinTrack to confirm what a bank or lender says you hold or owe."),
          p("Forecasts and estimates are labelled as estimates, with their assumptions shown. They describe what could happen if the assumptions hold, not what will happen."),
        ],
      },
      {
        heading: "Your responsibility",
        blocks: [p("You decide what to do with your money. We take great care that every calculation is correct, and every figure Finn states about your money is checked against your records before it is shown. If you ever find a figure that looks wrong, tell us through [Contact us](/contact) and we will look into it.")],
      },
    ],
  },
];

export const legalBySlug = (slug: string) => LEGAL_DOCS.find((d) => d.slug === slug);
