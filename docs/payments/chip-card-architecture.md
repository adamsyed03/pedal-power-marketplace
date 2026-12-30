# Payment architecture (Banca Intesa / NestPay 3D Pay Hosting)

Marina Marković confirmed this merchant is a 3D Pay Hosting merchant. The
controlling package is the bank-provided `3D Pay Hosting` package. It requires
`storetype=3d_pay_hosting` and prohibits `instalment` and `CallbackURL` in the
POST. The hosted manual states that payment is performed automatically by
NestPay and that card entry occurs on the bank-hosted page.

## Actual flow

```text
Customer → ridepogon.com/checkout → order persisted (PENDING)
        → POST /api/nestpay/prepare (server creates Hash v2 + non-card fields)
        → browser immediately POSTs those fields to the environment-pinned NestPay HPP
        → customer enters card data exclusively on the bank page
        → NestPay performs 3-D Secure and the payment automatically
        → NestPay POSTs the signed final result to /api/nestpay/callback
        → Pogon verifies Hash v2, merchant ID, order ID and amount
        → accepted mdStatus + Approved + ProcReturnCode 00 → PAID
          Declined/Error or unacceptable mdStatus → DECLINED
          ambiguous state → UNKNOWN, resolved only by Order Status query
        → customer is redirected to Pogon's result page
```

There is no second CC5 API Auth in the hosted flow. API credentials are not
required for the initial Hosted Sale; when configured, they remain server-only
and are consumed only by the protected read-only Order Status reconciliation.

`NESTPAY_ENV=test` is bound to `test.ridepogon.com` and the TEST endpoints.
`NESTPAY_ENV=production` is bound to `ridepogon.com` and the production
endpoints. Cross-environment endpoint, origin, and Vercel-scope combinations
are rejected before payment preparation.

Key files:

- `api/_lib/nestpay.mjs` — Hash v2, hosted form fields and response verification.
- `api/_lib/payment-flow.mjs` — idempotent hosted callback finalization.
- `api/nestpay/prepare.ts`, `api/nestpay/callback.ts` — HTTP surfaces.
- `api/_lib/reconcile.mjs`, `api/internal/reconcile.ts` — Order Status checks.
- `src/app/components/CardPayment.tsx` — automatic non-card POST to the bank.

StoreKey and API credentials are server-only. PAN, CVV and expiry are entered
only on the bank page and are never received, persisted or logged by Pogon.

## Bike preorder deposits

`/checkout?model=core&preorder=1` starts an explicit `purchaseType: "preorder"`
request. The server permits one unavailable bike with quantity one, without
accessories, promotion codes or game prizes. Normal full-price checkout still
rejects unavailable bikes. The deposit is calculated from the server catalog:
10% of the discounted preorder price now, with the remaining 90% and delivery
arranged before handover. Core+ receives 10% off its regular catalog price;
Cargo+ receives 7% off; Glide has no price discount. Delivery is excluded from
the deposit charge. The offer includes January 20, 2027 in Serbia: new preorders
and new v2 payment preparations close at `2027-01-20T23:00:00.000Z` (midnight
starting January 21 in Europe/Belgrade). Verified returns from payments started
before the cutoff can still finalize afterward.

The existing monetary columns and the sole line item describe the deposit
payment. New line names include `avans 10%`; `order_items[0].preorder` retains
the regular price, discount, discounted full bike price, deposit percentage,
deposit, remaining balance and offer deadline as a versioned snapshot. Existing
v1 orders retain their original 25% deposits and prices; they are never repriced.
This preserves the existing database total constraint
without requiring a migration. Payment preparation validates that snapshot
against every stored charge amount. The gateway receives the deposit, and a
preorder callback must include an amount matching that deposit before payment
can be finalized. Public status, payment preparation and confirmation emails
show the full bike price and remaining balance separately from the charge.

The standard server configuration requirements still apply: Supabase order
storage, Turnstile, and environment-matched NestPay credentials. Plain Vite
does not run checkout/payment functions; use the fullstack development command
for those endpoints. Payment success confirms the deposit payment, not payment
of the remaining bike balance.
