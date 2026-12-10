# POGON UK implementation report

Implemented 10 December 2026 in the local repository. Nothing has been deployed.

## Release position

The UK surface remains an **enquiry service**: no orders, payments, deposits or reservations. Legal pages do not establish product conformity, business registrations or complete legal compliance. Several facts and operational arrangements still require confirmation. Privacy work below applies to current enquiries as well as a future retail launch.

## Implemented

- Central public business configuration in src/uk/company.mjs: company identity, number, office, email, evidence reference, update date and unresolved operational fields. Telephone, WhatsApp number, VAT number and trading/returns addresses are null. No placeholder numbers or private officer/company credentials are displayed.
- Shared UK footer with the corporate disclosure, dynamic year, email, conditional telephone/VAT information, eight legal links and Cookie Settings. The office is identified as a legal correspondence address, not a confirmed showroom or returns facility.
- Permanent pages at /uk/terms-and-conditions, /uk/privacy-policy, /uk/cookie-policy, /uk/returns-and-refunds, /uk/delivery, /uk/warranty, /uk/recycling and /uk/contact.
- Cancellation, refund and faulty-goods information, including a copyable model cancellation form, text download and separate print view. No invented bulky-return fee, delivery commitment, battery degradation limit or recycling membership.
- Equal accept/reject consent actions, granular preferences initially off, a versioned 180-day choice, expiry/malformed-record handling, storage-failure protection and withdrawal. Known accessible optional storage is cleared for rejected categories.
- UK PostHog, Meta Pixel and Google Ads loading/events disabled, including HTML bootstraps and lead conversions. The shared no-JavaScript Meta image was removed. Accepting cookies does not activate unreviewed UK providers. Tracking configuration records audit status, rather than acting as an activation switch.
- UK enquiries now use the existing /api/contact server route with validation, bounded fields, request-size/origin checks and the existing process-local rate limiter. The contact form has a honeypot. Existing CRM storage and admin labels are retained without a schema change or new serverless function.
- CRM records state no general marketing consent, the privacy notice version and requested follow-up. Fold requests are recorded as one requested availability notification. Enquiries create no newsletter subscription.
- UK product information now includes qualified catalogue figures, unresolved specifications, policy links, battery safety and GB EAPC information. Conflicting landing battery figures were aligned with the catalogue but remain subject to final UK verification. No conformity or road-legal claim is made.
- Unsupported UK testimonials, scarcity language, copied road-legal assurances and promotional popup were suppressed. GPS, service and demonstration claims were qualified.
- Fourteen static UK documents: home, four products, eight information pages and a not-found page, with English metadata, UK organisation data and no embedded advertising. Vercel routes and sitemap entries were added.
- Existing components and brand styling were reused. No dependency was installed. Serbian checkout/payment behaviour remains separate.

## Audit findings

| Area | Evidence and outcome |
| --- | --- |
| Architecture | React 18, Vite 6, Tailwind, pathname routing and Vercel functions. UK product/enquiry components are separate. |
| Purchasing | No UK checkout exists. The Serbian hosted Banca Intesa/NestPay journey is not a UK payment option. |
| Data services | Vercel hosting; Cloudflare R2 video delivery; existing Supabase CRM; configured SMTP and company Gmail contact mailbox. |
| Storage | Consent is the new persistent UK storage. UK cart persistence and copied lead-popup storage no longer run. The website does not connect to bicycle GPS/app telemetry. |
| Secrets | Required local server configuration names are present. No secret variable names use VITE_. Configured server secret values were scanned against compiled JS with zero matches; no values are recorded here. Only .env.example is tracked. |
| Access controls | Repository SQL enables lead RLS and restricts reads/updates to the designated admin. Anonymous inserts remain available for other surfaces and need an operational abuse review. Production grants were not inspected or changed. |
| Security | UK headers add HSTS, nosniff, referrer and device-permission restrictions. Production HTTPS/provider settings need deployment verification. Process-local rate limiting is not distributed abuse prevention. |
| Accessibility | Semantic headings, labelled forms, status/error messages, keyboard-managed Radix preferences, focus styling, equal consent actions, responsive layouts and stronger UK form contrast. Full WCAG conformance is not claimed. |

## Required confirmations and operational work

| Category | Outstanding action |
| --- | --- |
| Mandatory disclosures | Confirm customer-service phone, any applicable trading/correspondence address and VAT status. Publish a real VAT number when applicable. Recheck the current Companies House overview and filings before deployment. |
| Consumer information | Confirm regions, Northern Ireland/island restrictions, processing/transit times, all delivery charges, return destination, specialist return cost or reasonable maximum estimate, and actual servicing/complaint arrangements. Populate configuration and update notices before sales. |
| Future checkout | Build a UK order review/correction flow showing quantities, all taxes/charges, optional extras, delivery/cancellation details, accessible terms and an unambiguous “Place order and pay” button. Supply contractual information and the cancellation instructions/form in a durable confirmation email/document. No UK purchasing flow exists to verify yet. |
| Privacy, including current enquiries | Confirm Supabase region/retention, SMTP provider, staff/processor access and international transfers. Put an applicable adequacy basis or UK transfer mechanism/risk assessment in place where needed. Confirm enquiry, complaint and log retention and implement deletion/review routines. Assign owners for rights requests and complaints, including acknowledgement within 30 days. The notice cannot replace these operations. |
| Commercial warranty | Approve the two-year guarantee, coverage, proportionate exclusions, battery arrangements, territorial servicing and collection/repair process. Provide it in a durable form. Statutory rights remain independent. |
| Separate WEEE registrations | Confirm the importer/own-brand producer role, tonnage and producer registration/compliance route. Non-type-approved electric bicycles can fall within WEEE. As direct retailer, establish and publish lawful take-back or applicable distributor scheme arrangements. |
| Batteries and packaging | Traction batteries normally fall within the industrial definition. If POGON first places them on the UK market, assess producer registration, reporting, applicable free take-back and authorised treatment arrangements. Industrial registration is normally due within 28 days of first placing on the market. The 32 kg portable retail rule is separate. Assess packaging/EPR duties against actual role, turnover and tonnage. |
| Product safety/conformity | Obtain evidence for continuous motor rating, assistance cut-off, pedals, throttle approval/behaviour, markings, final batteries/chargers, loading limits, instructions, manufacturer and responsible operator. Assess GB/NI requirements separately, including battery protections and transport evidence. CE, UKCA, EN 15194 and other certifications are not represented as verified. |
| Recommended verification | Complete real desktop/mobile, keyboard, screen-reader, download/print and consent interaction checks. Verify controlled live SMTP/CRM connectivity and production HTTPS/headers. Consider distributed abuse protection and independent legal review. |

## Official verification

The indexed [Companies House incorporation filing](https://find-and-update.company-information.service.gov.uk/company/17613323/filing-history/MzU1ODc5MDQyN2FkaXF6a2N4/document) corroborates the supplied name, number, England and Wales jurisdiction and office. The live overview was unavailable through the research tool. This is incorporation evidence, not verification of the entire current register; recheck before deployment.

Consumer information was checked against [GOV.UK distance selling](https://www.gov.uk/online-and-distance-selling-for-businesses), [online selling](https://www.gov.uk/online-and-distance-selling-for-businesses/online-selling), [returns guidance](https://www.gov.uk/accepting-returns-and-giving-refunds), the [Consumer Contracts Regulations](https://www.legislation.gov.uk/uksi/2013/3134/body/2020-12-31) and CRA sections [20](https://www.legislation.gov.uk/ukpga/2015/15/section/20), [23](https://www.legislation.gov.uk/ukpga/2015/15/section/23) and [24](https://www.legislation.gov.uk/ukpga/2015/15/section/24).

The CMA’s [unfair commercial practices guidance](https://www.gov.uk/government/publications/unfair-commercial-practices-cma207), updated November 2025, covers pricing/reviews under provisions applying from 6 April 2025. Unsupported UK reviews were suppressed rather than labelled verified.

The ICO’s [storage/access guidance](https://ico.org.uk/for-organisations/direct-marketing-and-privacy-and-electronic-communications/guidance-on-the-use-of-storage-and-access-technologies/) covers technologies beyond cookies. Its [June 2026 complaints update](https://ico.org.uk/about-the-ico/media-centre/news-and-blogs/2026/06/new-data-protection-complaints-law-now-in-force) confirms clear complaint routes and 30-day acknowledgements. This phased DUAA duty is treated as already applicable.

Product review used [EAPC rules](https://www.gov.uk/electric-bike-rules), the [GB information sheet](https://www.gov.uk/government/publications/electrically-assisted-pedal-cycles-eapcs/electrically-assisted-pedal-cycles-eapcs-in-great-britain-information-sheet), [battery user safety](https://www.gov.uk/government/publications/battery-safety-for-e-cycle-users/battery-safety-for-e-cycle-users) and [OPSS statutory battery guidelines](https://www.gov.uk/guidance/statutory-guidelines-on-lithium-ion-battery-safety-for-e-bikes).

Environmental assessment used [WEEE producer guidance](https://www.gov.uk/guidance/electrical-and-electronic-equipment-eee-producer-responsibility), [retailer duties](https://www.gov.uk/electricalwaste-producer-supplier-responsibilities), [battery producer duties](https://www.gov.uk/guidance/waste-batteries-producer-responsibility) and [classification guidance](https://www.gov.uk/guidance/regulations-batteries-and-waste-batteries). Supply-chain classification is an inference from intended import/own-brand sales, pending business confirmation.

## Validation

- Production build passed, including 14 UK documents. Vite reports a chunk-size advisory.
- Automated suite: 153 passing tests, including consent choices, expiry/storage failures, fallback tracking guards and an isolated UK client → API → mocked CRM success/failure flow. No real customer records or emails were created.
- The static UK checker validates 14 documents, 112 footer legal links, route destinations, assets, company data and cancellation form controls. Run npm run build, then npm run uk:check.
- The repository provides no lint command or lint configuration.
- Browser QA was unavailable: the computer-use host returned “The browser access host is unavailable”. Desktop/mobile appearance, live UI consent interaction and visual accessibility are unverified.
- No deployment, real transaction, production migration or external message was performed.
