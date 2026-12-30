# Pogon withdrawal draft: source and verification notes

Review date: 30 December 2026.

`pogon-obrazac-za-odustanak-DRAFT.pdf` is a Pogon-authored, printable, one-page draft. It is not described as an official form or as a verified/compliant reproduction of the current prescribed appendix. The draft uses the seller details confirmed by the business and provides a plain withdrawal statement, product/order identification, contract and receipt dates, optional reasons, consumer name/address, signature where sent on paper/fax, and completion date. No consumer data is prefilled.

Primary evidence: the [Ministry's current bylaws index](https://must.gov.rs/tekst/sr/410/podzakonski-akti.php) lists the withdrawal-form regulation in *Službeni glasnik RS*, **82/2026**. Its parsed page did not expose a downloadable current appendix. Searches did not retrieve the current official appendix bytes. A direct HTML request could not connect; the subsequent approval request for external access was aborted. Accordingly, the current official appendix, exact layout and current-template byte hash remain **unverified**.

The [Parliament's enacted Consumer Protection Act](https://www.parlament.gov.rs/upload/archive/files/lat/pdf/zakoni/14_saziv/1317-26-lat..pdf), Article 29, permits the prescribed form or another unambiguous withdrawal declaration. This draft is intended as an additional practical declaration, not a substitute for the trader's obligation to supply the prescribed form and information. Article 32 addresses durable confirmation documents.

Secondary research leads, not proof of the official appendix: [Neobilten regulation text](https://www.neobilten.com/pravilnik-o-obliku-i-sadrzini-obrasca-za-odustanak-od-ugovora-na-daljinu-ili-ugovora-koji-se-zakljucuje-izvan-poslovnih-prostorija/?lang=lat) and [Stav regulation text](https://stav.nonnotech.com/akt/pravilnik-o-obliku-i-sadrzini-obrasca-za-odustanak-od-ugovora-na-daljinu). These identify 82/2026 and report replacement of 21/2022. Do not treat the older bundled PDF as current solely on that basis.

The original two-page 2022 Ministry PDF remains unchanged at `obrazac-za-odustanak.pdf`, SHA-256 `488e208726a7aade14818e16cf6f8a8db5fbc1201bc378df1f2978b6a35ac256`. It is retained to preserve existing byte-based references and historical contracts. Do not overwrite that path. The current-form verification flag remains false; generating this draft does not approve legal terms or enable payments.

Rebuild the draft with `node scripts/generate-preorder-withdrawal-draft.mjs`. Typography uses the repository's licensed Liberation Sans assets. The generated PDF states its draft status prominently and includes the draft version in its footer. Verify every page visually after regeneration.

Generated draft version: `pogon-draft-2026-12-30-1`; one A4 page; 31,921 bytes; SHA-256 `aa09166177948b98e655c047e8614205e7f236bce0bc2869c4b1949a314b5ba8`. The page was rendered through the existing PDF.js/canvas fallback and visually inspected: Serbian characters, seller fields, blank writing lines, draft banner and footer are legible, without overlap or clipping. The local review preview is `tmp/pdfs/pogon-withdrawal-draft-page-1.png`.
