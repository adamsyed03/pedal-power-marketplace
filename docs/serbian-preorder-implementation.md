# Serbian preorder implementation and launch review

Branch: `feat/serbian-preorder-safeguards`. Source edits were made locally; the later Vercel project-setting updates are recorded below. The working changes that preceded this request were preserved. No deploy, push, production migration, real email or real payment was performed by the agent. `src/uk` and `tests/uk-*` were not edited for this request; the existing dirty UK isolation test was preserved.

**New preorders remain blocked for unresolved terms.** Pogon confirmed pickup readiness and courier dispatch on **1 February 2027**, **3,900 RSD** Serbia-wide courier shipping, and payment of the remaining **90% by bank transfer**. Dispatch is not a promise of receipt on that date. The latest courier receipt date, balance deadline/reference, shipping collection timing, return-cost rule and legal/form/privacy review remain open. This implementation is not a legal-compliance certification.

## What was already present

Server catalog pricing; 10% new advance calculations and historical 25% arithmetic; signed NestPay response verification; server-driven payment status; a required terms checkbox; atomic email claims; authenticated admin access. The new work extends those patterns rather than adding another checkout or fiscal provider.

## Files and behavior

| File | Change |
| --- | --- |
| `src/lib/preorder-policy.mjs` | Browser-safe shared configuration imported authoritatively by the server: Serbian seller, per-model calendar dates and confirmation, deposit percentage, legal/form versions, shipping, balance timing/method, return-cost rule and verified reference-price evidence. Unresolved facts fail closed. |
| `src/lib/preorder.mjs` | Campaign cutoff remains 20 January 2027 inclusive in Serbia. Core and Cargo arithmetic remains 10% and 7% below their catalog bases; new advances are 10% of the offered bike price. Discount claims require matching verified previous-price evidence. |
| `src/lib/preorder-legal.mjs` | Versioned draft Serbian, English and Russian terms, withdrawal notices, refund/delay/conformity/privacy text. Serbian durable text accompanies translated accepted documents. Existing bank/RSD disclosures are retained. |
| `api/_lib/preorder-contract.mjs` | Builds and validates immutable version-3 order evidence: product/features, prices, advance/balance, shipping, seller, promised date, exact legal text and hashes, language, consents and timestamps. Pickup is free in the server calculation and snapshot. Displayed quote echoes must match server calculations; retries compare against the saved contract and reject edited accepted details. |
| `api/_lib/catalog.mjs` | Calculates the authoritative advance, balance and per-order shipping from trusted policy/catalog data. |
| `api/_lib/validation.mjs` | Requires terms and withdrawal acceptance/current versions; fiscal-email consent stays optional. Captures price/date/policy-version echoes for validation instead of trusting browser amounts. |
| `api/_lib/order.mjs` | Validates saved v1/v2/v3 amounts without repricing historical orders. New initiation checks current launch gates and the saved delivery promise; verified callbacks continue to use saved evidence. |
| `api/checkout/create.ts` | Blocks unresolved new preorders before CAPTCHA/database work, persists the contract in existing `order_items`, and preserves idempotent legacy order behavior. Edited retries return 409 before any write or replacement access token. |
| `api/nestpay/prepare.ts` | Reports policy/date blockers before gateway initiation. |
| `api/_lib/payment-flow.mjs` | Requires a successful conditional payable-state update; verified PAID creates idempotent tasks and dispatches confirmation. Repeated paid callbacks repair missing work. Email/task errors preserve payment state. |
| `api/_lib/reconcile.mjs` | Verified paid reconciliation invokes the same task/confirmation handling. Existing bank-status querying remains test-mode only. |
| `api/_lib/confirmation.mjs` | PAID-only confirmation, one atomic claim, bounded attempts/backoff, retry state, final admin alert task. Uncertain SMTP acceptance is retained for manual review rather than resent automatically. |
| `api/_lib/email.mjs` | Snapshot-based paid-order details, withdrawal/refund/complaint information, real PDF attachments, stable Message-ID, safe error classification and SMTP timeouts. |
| `api/_lib/payment-documents.mjs` | Generates accepted overview/terms and withdrawal-notice PDFs with embedded Serbian/Cyrillic-capable fonts. Attaches the unchanged official form after matching its saved verified hash. |
| `api/_assets/*` | Liberation Sans regular/bold and SIL OFL license. |
| `public/legal/obrazac-za-odustanak.pdf` | Unchanged two-page historical ministry publication dated 7 February 2022. The current Ministry index lists regulation 82/2026; the current official appendix was not obtained and verified remains false. |
| `public/legal/pogon-obrazac-za-odustanak-DRAFT.pdf`, `scripts/generate-preorder-withdrawal-draft.mjs`, `public/legal/withdrawal-form-source-notes.md` | Separate seller-prefilled, one-page printable withdrawal declaration, prominently labelled an authored draft. Visually checked. It does not replace the required official template or unlock payments; the historical PDF bytes are preserved. |
| `api/_lib/preorder-calendar.mjs` | Belgrade calendar deadlines, 14-day withdrawal refund deadline, five-day non-delivery deadline and next-working-day reminders, including configured 2026/27 holidays. |
| `api/_lib/preorder-withdrawal.mjs` | Normalized order/email matching without public existence disclosure, durable hashed-IP rate limit, stored statement, immediate receipt acknowledgment/outbox and refund-review task. Never performs refunds. |
| `api/_lib/preorder-workflow.mjs` | Idempotent advance/sale/refund fiscal tasks, original receipt references, recorded buyer agreement to new dates, delivery/refund events, receipt consent enforcement and manual task resolution. Persisted event task definitions support repair after a process failure. |
| `api/_lib/preorder-worker.mjs` | Bounded retry/repair worker, isolated item failures, missing-task RPCs, final-failure and stalled-claim admin alerts. |
| `api/_lib/supabase.mjs` | Conditional email claims reject stale attempt counters, persist retry/final status, select due work and bound database network waits. |
| `api/orders/status.ts` | Returns saved contract/seller/date; also handles the withdrawal POST action without creating another serverless entry point. |
| `api/admin/orders.ts` | Authenticated workflow GET/actions, receipt records, event evidence, review-task completion and authenticated scheduled retry action. |
| `src/app/components/Checkout.tsx` | Model features, VAT-inclusive price, advance, balance/payment arrangement, shipping, latest date, seller/rights/links beside the exact final button; required unticked acceptances and separate optional unticked fiscal consent; default gate blocks submission. |
| `src/app/components/Turnstile.tsx` | Makes missing/failed security-check notices readable against the checkout's light background. |
| `src/app/components/CardPayment.tsx` | Advance/payment wording and saved-order details. |
| `src/app/components/PaymentResult.tsx` | Saved contract/date/receipt channel, rights links and additional withdrawal option. |
| `src/app/components/PreorderLegalContent.tsx` | Shared draft terms/notice/rights/privacy renderer. |
| `src/app/components/WithdrawalRequestForm.tsx` | Optional online clear-statement form; email/post remain valid; generic success response. |
| `src/app/components/PurchaseTerms.tsx` | Shared legal draft plus retained merchant, in-stock shipping, pickup and bank disclosures. |
| `src/app/components/CustomerPolicy.tsx` | Shared refund/complaint/privacy extensions and online withdrawal form. |
| `src/app/components/PreorderOperationsPanel.tsx` | Admin fiscal receipt records, delivery/refund/consent evidence, withdrawal and email tasks, completed-review evidence, and shared checkout links for CRM leads. Records issued receipts; does not issue them. |
| `src/app/components/AdminLeads.tsx` | Integrates the operations panel with existing admin session renewal and CRM leads. |
| `src/lib/analytics.ts`, tracking guards in `index.html` | Prevent PostHog/session replay and Google/Meta tracking from loading or queuing on Serbian checkout, payment, admin and withdrawal-form pages, including order-access query tokens. Public product analytics retain their existing behavior. |
| `src/app/components/LeadContactModal.tsx` | Clarifies a lead is a nonbinding enquiry with no payment obligation or promised reservation. |
| `src/app/App.tsx`, `PromotionBanner.tsx`, `product/ProductPage.tsx`, `product/ProductPurchasePanel.tsx` | Shared availability gates and suppression of unsupported crossed-out prices, percentages and saving claims. |
| `public/pretplata/index.html`, `public/pretplata/main.js` | Removes the contradictory old standalone advance campaign; links to the current model/checkout/rights flow without creating an obligation. |
| `scripts/seo-content.mjs`, `preorder-metadata.mjs`, `prerender-homepage.mjs`, `prerender-products.mjs`, `generate-seo-pages.mjs` | Shared campaign-price metadata separates displayed pricing from permission to take payment. Serbian generated homepage/product/SEO files and CSS are refreshed by their generators. |
| `scripts/export-preorder-review.mjs` | Regenerates one lawyer-review Markdown file from shared text, UI copy and rendered Serbian legal pages. |
| `supabase/serbian_preorder_workflow.DRAFT.sql` | Additive draft only: retry fields, task/event/withdrawal/rate-limit records, service-role-only repair/rate-limit RPCs, RLS and new-contract immutability trigger. Not applied. |
| `vercel.json`, `tests/vercel-config.test.mjs` | Bundles document assets and preserves worker execution headroom. Recovery now runs daily at 06:00 UTC, compatible with Hobby scheduling; a regression check prevents a repeating minute/hour field. Immediate verified-payment confirmation and authenticated manual retries remain. No extra serverless function was added. |
| `package.json`, `package-lock.json`, `ATTRIBUTIONS.md` | PDFKit dependency and font/form attribution. Audit found no advisories in PDFKit/new dependencies; existing dependency advisories remain outside this change. |
| `.gitignore` | Excludes local synthetic document/visual-check artifacts. |
| `tests/confirmation-outbox.test.mjs`, `preorder-policy.test.mjs`, `preorder-workflow.test.mjs`, `preorder-workflow-audit.test.mjs`, `helpers/preorder-fixtures.mjs` | Synthetic approval fixtures and behavioral coverage for paid-only mail, three PDFs, retry/uncertain delivery, fixed dates, snapshots, acceptance/version/amount checks, fiscal tasks/consent, pickup and deadlines. |
| `tests/preorder.test.mjs`, `preorder-ui.test.mjs`, `preorder-metadata.test.mjs`, `nestpay.test.mjs` | Historical 25%/10% preservation, SSR notices/unchecked consents, current metadata and retained bank disclosures. |
| `tests/preorder-idempotency.test.mjs`, `preorder-privacy.test.mjs` | Changed retries reject before writes/token rotation; unchanged retries use saved evidence. Private pages never initialize analytics/session replay. |

## Required before opening new payments

1. Seller confirmed by Pogon: **POGON MOBILITY DOO BEOGRAD; Temišvarska 25B, 11102 Beograd, Srbija; PIB 115472260; MB 22162721**. RSD beneficiary: **POGON MOBILITY DOO BEOGRAD**, **Banca Intesa**, **160-6000002510266-40**. Existing contact is pogonmobility@gmail.com / +381 63 15 05 003. The registered office is not a showroom/pickup site; existing pickup location is Save Maskovica 3, Beograd, by appointment.
2. Pickup readiness and courier dispatch are confirmed for **2027-02-01**. Supply a fixed latest courier **receipt** date for each model, in `YYYY-MM-DD`, Europe/Belgrade. New snapshots label pickup readiness explicitly; historical delivery promises are unchanged.
3. Shipping is **3,900 RSD across Serbia**, pickup is zero. Confirm when shipping is collected and the payment deadline/reference for the remaining 90% bank transfer. The app does not collect the balance online or provide a complete balance-transfer reconciliation ledger. `PAID` means the initial charge only.
4. Review the complete legal/privacy text and translations, return address, return-cost payer/estimate and collection obligations, statutory complaints/conformity information, and the current official form. Lawyer review is the requested project safeguard, not a claim that legislation requires hiring a lawyer. Increment legal versions for approved wording; preserve accepted snapshots.
5. Core+ and Cargo+ reference prices were confirmed by Pogon on 30 December 2026 and are configured with owner-confirmation references below. Retain the underlying price-history records for review. Other models still require verified history and a matching reference before any price-reduction claim; discounted arithmetic alone is not proof of a lawful reference price.
6. Review the draft SQL. Apply it first to an authorized staging database, verify constraints/RLS/RPCs and then separately authorize production application. This task executed no migration.
7. Confirm SMTP credentials/deliverability, authorized sender, admin monitoring and refund handling staff. Supply `CRON_SECRET` securely. Default recovery is daily at 06:00 UTC (Hobby can invoke within that hour), so a failed immediate send may wait until the next run. Use authenticated manual retry for prompt recovery; a more frequent production schedule needs a supported plan/scheduler. Backoff durations are minimum eligibility delays. Check deployed asset bundling and Fluid Compute/function duration before opening payments.
8. Confirm accountant instructions, PDV registration/rate, fiscal solution, real receipt issuance clock, printed/electronic delivery, advance closing, subsequent 90% receipts and daily bank reconciliation. The app creates tasks, not tax documents.
9. Complete bank-supervised staging/production acceptance for callbacks, amounts, instalments/surcharges, duplicate returns, refunds and missing browser returns. No real payment or email has been used as evidence here. Existing missing-return/UNKNOWN bank reconciliation remains an operational/bank-integration question; a callback that never reaches the server cannot be assumed paid. Bank-status querying in this repo remains test-mode only.
10. Supply privacy controller/processor/transfers/retention details. The new rate-limit record is pseudonymous, not asserted to be anonymous. Customer/card data must not enter application logs.

## Operating notes

- `PAID` describes the verified initial charge, not collection of the entire bike price. Later payments/refunds and receipt issuance require real external action and reconciliation.
- Monitor open tasks daily and contact delayed buyers promptly. Offer a new date or refund; record the buyer's express agreement before treating a new date as accepted. Record non-delivery termination to create the five-day refund task.
- Online withdrawal is additional. Email, post and any clear statement remain valid. Staff must record and process those channels with the same deadlines. No automatic bank refund runs.
- Known failed sends retry up to five attempts. Uncertain SMTP acceptance, process-crash claims and final failures produce admin review tasks. Resolve provider delivery first; blindly resetting a claim could duplicate mail.
- Task repair is idempotent. A persisted delivery/refund/termination event carries its original task definition and deadline; the worker repairs a missing task after an interrupted write.
- Historical orders retain accepted amounts and available evidence. Missing historical terms/notice/date are reported for source-document review, not reconstructed from the new draft.

## Review deliverables

- All customer legal copy: `docs/serbian-preorder-legal-review.md` (regenerate with `node scripts/export-preorder-review.mjs`).
- Exact supplementary UI copy: `docs/serbian-preorder-ui-copy.md` (also embedded in the combined lawyer file).
- Accountant review and primary sources: `docs/serbian-preorder-accountant-review.md`.
- Printable additional withdrawal draft: `public/legal/pogon-obrazac-za-odustanak-DRAFT.pdf`; current official-form access/provenance details: `public/legal/withdrawal-form-source-notes.md`.
- Additive migration for review: `supabase/serbian_preorder_workflow.DRAFT.sql`.

## Open legal questions

Standard-model online preorders do not by themselves fall within the customized-goods exception. A blanket non-refundable advance clause would restrict withdrawal rights; the implementation preserves those rights, including for online contracts collected in person. Article 35 own-cost collection is a narrower rule for qualifying off-premises contracts where the goods were delivered at home when the contract was concluded and cannot ordinarily be posted back. Confirm the applicable return address and return-cost disclosure. [Consumer Protection Act, articles 3 and 29–38](https://www.parlament.gov.rs/upload/archive/files/lat/pdf/zakoni/14_saziv/1317-26-lat..pdf).

Article 6 contains a broad online price-list duty. The detailed portal regime identifies traders through regulation; a bicycle-only seller appears outside the specified grocery/household categories, but that does not settle the broader duty. Confirm current applicability, including the reported 98/2026 amendment, with the Ministry/counsel before assuming an exemption. [Official portal guidance](https://data.gov.rs/sr/posts/vodic-za-dostavljanje-i-objavljivanje-cenovnika-proizvoda-na-portalu-otvorenih-podataka-3/). Remaining review topics include privacy retention/transfers, fiscal receipts and previous-price evidence.

## Confirmed preorder prices, 30 December 2026

Pogon confirmed the original selling prices and clarified the requested reductions in response to the previous-price verification question: **Core+ 145,000 RSD with 10% off; Cargo+ 134,000 RSD with 7% off**. This supersedes the immediately preceding request for 10% on both. The policy references `owner-confirmation-2026-12-30-core` and `owner-confirmation-2026-12-30-cargo` record this owner confirmation; no independent price-history audit is claimed. Keep the underlying price-history records with the business's advertising evidence.

| Model | Original price | Preorder price | Advance (10%) | Remaining 90% |
| --- | ---: | ---: | ---: | ---: |
| Core+ | 145,000 RSD | 130,500 RSD | 13,050 RSD | 117,450 RSD |
| Cargo+ | 134,000 RSD | 124,620 RSD | 12,462 RSD | 112,158 RSD |

The reduced price and verified reference-price display follow the campaign period through 20 January 2027, independently of whether new payments are enabled. The existing fulfillment/legal launch gates still control payment availability. Glide has no price reduction, and accepted historical orders retain their saved amounts.

## Deployment follow-up, 30 December 2026

GitHub reported failures for commit `343435b` on all three Vercel projects. The newly added `*/10 * * * *` schedule was independently incompatible with Hobby and was changed to a daily schedule. [Vercel confirms more frequent Hobby cron expressions fail deployment](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing).

The local `vercel build` packaging check was also attempted. Its builder dependency installation stopped with Windows `EPERM` while creating symlinks in the CLI cache, before application packaging. No system security settings were changed. The normal production build and test suite are checked separately; successful hosted function packaging still needs the authenticated deployment log/retry.

The user's subsequent commit `6890eb8` also reports failures on `pedal-power-marketplace` and `pedal-power-marketplace-sm1c` (22:09:51 UTC). The staging status is green but its description is **Canceled by Ignored Build Step**, so it is not evidence of a successful staging build.

After the user re-authenticated the Vercel CLI, the deployment API confirmed the same pre-build rejection for both failed projects: **"The value for maxDuration must be between 1 second and 60 seconds"**. The repository requested 300 seconds without explicitly enabling Fluid compute. `vercel.json` now sets `fluid: true`, which enables Fluid for deployments using this configuration and supports the existing 300-second limit on Hobby. This preserves the preorder worker's 180-second budget rather than shortening a running mail/task operation. [Vercel's per-deployment Fluid setting](https://vercel.com/docs/project-configuration/vercel-json#fluid) and [duration limits](https://vercel.com/docs/functions/configuring-functions/duration).

`.vercelignore` also excludes `tmp/` so local preview screenshots, generated review PDFs and browser profiles are not uploaded by a future CLI deployment. Required runtime assets under `api/_assets/` and `public/legal/` remain included. These are local fixes; no deployment was triggered and hosted success remains unverified, following the user's explicit no-deploy instruction.

The next commit, `491e224`, included `fluid: true` but both projects still rejected the 300-second timeout before building. The file-only change did not resolve the failure. Reading each project's effective `defaultResourceConfig` showed `fluid: false`, a 10-second default and legacy memory settings. The two affected projects (`pedal-power-marketplace` and `pedal-power-marketplace-sm1c`) were then updated through Vercel's project API with only `resourceConfig.fluid: true`. Both now report effective `fluid: true` and `functionDefaultTimeout: 300`. No plan upgrade or deployment was triggered. The existing 300-second function limit and 180-second worker budget were preserved; a new deployment is still needed to confirm hosted build success. The staging project's green status remains an ignored build, not a successful validation. [Vercel project-setting API](https://vercel.com/docs/rest-api/projects/update-an-existing-project).

## Validation

### Production release, 31 December 2026

The user explicitly authorized deployment after the earlier no-deploy instruction. The website was published to the existing `pedal-power-marketplace-sm1c` production project as `dpl_64yVePGNXLwUSgQeS227T38MwHA7`, from commit `9a83a23` plus the local database compatibility changes described here. Vercel reports READY; both `ridepogon.com` and `www.ridepogon.com` point to this deployment. No branch was pushed, production migration applied, real payment made or test email sent.

Read-only, zero-row checks using the existing production database configuration found the original confirmation fields but not the four new retry fields or preorder workflow tables. `api/_lib/supabase.mjs` now falls back to the original atomic confirmation claim only for ordinary/legacy orders and explicitly identified missing retry columns. Concurrent callback locks, exact attempt predicates, the five-attempt cap, token-bound completion and uncertain-send claims remain protected. New v3 claims require the newer schema. Database error metadata exposes only a sanitized code and an allowlisted column name. `api/_lib/preorder-worker.mjs` preserves legacy email retries and reports `workflowUnavailable` when the new task table is absent. New regression coverage is in `tests/confirmation-schema-compat.test.mjs` and `tests/preorder-workflow.test.mjs`.

All **251 tests passed** before deployment, and the hosted production build completed successfully. Live mobile Chrome checks at 390 × 844 verified Core+ 130,500 RSD / 13,050 RSD advance and Cargo+ 124,620 RSD / 12,462 RSD advance, their crossed-out reference prices, and no horizontal overflow. Read-only live checks verified the www redirect and expected checkout/status/admin HTTP responses. The price update is live; new preorder payments remain blocked by the existing policy requirements. New fiscal/withdrawal workflow storage and the online withdrawal form still require the separately reviewed database migration; email/post withdrawal options remain available.

Price-display follow-up: the homepage and all three product pages were checked at mobile and desktop sizes; all 16 screenshots were inspected with no horizontal overflow. Core+ and Cargo+ show the confirmed original price, reduced campaign price and correct percentage; Glide has no reduction claim. The mobile sticky bar was then simplified and the final Core+/Cargo+ mobile captures were rechecked. The production build and all 240 tests pass, including price visibility while checkout is blocked, campaign expiry, metadata and historical orders. No deployment or real payment was performed.

The wider `npm run seo:check` still reports seven existing issues in the unchanged `public/pretplata/index.html` and `public/uzbrdo/index.html` pages (noindex classification, discovery links, canonical and H1 checks). No product-price failure remains in the full test suite; those unrelated page/checker issues were not changed in this task.

Full suite: **240 tests passed, zero failures** (`npm test`). Final production build passed (`npm run build`; Vite chunk-size advisory remains). Whitespace validation passed. New and historical payment/database/email behavior was exercised with synthetic data and mocks; no real transaction occurred. The additive SQL was reviewed as a draft and was not executed against a database, so staging database verification remains required. All 15 latest Serbian/Russian courier, pickup and historical-form PDF preview pages were visually inspected, plus the one-page authored withdrawal draft. Serbian diacritics and Cyrillic render correctly.

The final Core product, preorder checkout and withdrawal form were checked in isolated headless Chrome at **390 × 844** and **1440 × 1000**. All twelve refreshed screenshots were visually inspected: no clipping, overlapping controls or horizontal overflow; the dates, shipping fee and bank account wrap correctly. Consent boxes remain unticked. New orders remain visibly blocked and the final committing button is disabled. All nonlocal requests were blocked; no form was submitted. The security widget therefore exercised its unavailable state, not a live CAPTCHA/bank flow. Browser evidence is local and ignored under `tmp/preorder-visual/`.

The browser check also revealed older Google/Meta scripts in the shared HTML shell. They now share the private-page exclusion with the PostHog/session-replay guard. Behavioral tests verify that private routes neither queue those events nor initialize analytics; public product behavior remains as before. The final captured checkout requested no tracking provider (the deliberately blocked security widget is separate). The rebuilt mobile and desktop security-error screenshots were inspected again; the notice is readable and the order button remains disabled.

### Glide stock update, 31 December 2026

The user confirmed Glide is in stock and does not require an advance. The browser, server and SEO catalogs now mark Glide available at 165,000 RSD. Its product panel and homepage show stock availability, ordinary purchase links and no Glide advance or balance quote. Old Glide preorder checkout links resolve to ordinary full-price checkout; new server requests explicitly asking for a Glide preorder are rejected. Saved historical Glide advance orders retain their accepted amounts. Admin contact links and WhatsApp wording follow current stock availability. Core+/Cargo+ preorder pricing and gates, and UK behavior, remain unchanged.

All **254 tests passed**, including mocked order creation and bank-payment preparation at 165,000 RSD for pickup and 168,900 RSD for courier delivery. The local and hosted production builds passed. Production deployment `dpl_5tWK1858XT6ST9pKAndbTaUE8rA8` is READY and assigned to `ridepogon.com` and `www.ridepogon.com`. Live mobile and desktop browser checks verified the Glide buy button, ordinary/cart/old-preorder checkout links, pickup and courier totals, and no horizontal overflow. Form/payment API requests were blocked during these checks; no real order, payment or email was submitted. No database migration or git push was performed.
