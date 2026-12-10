import { UK_COMPANY } from './company.mjs';
import type { UkProductKey } from './ukMarket';
export const UK_PRODUCT_FACTS = {
  cargo: { range: '140–150 km', battery: '1512 Wh', voltage: '48 V', ah: null, weight: null },
  core: { range: '140–150 km', battery: '1512 Wh', voltage: '48 V', ah: null, weight: 'Approximately 25 kg' },
  glide: { range: '90–110 km', battery: '1200 Wh', voltage: '48 V', ah: '25 Ah', weight: null },
  fold: { range: null, battery: null, voltage: null, ah: null, weight: null },
} as const;
export function UkLaunchNotice() {
  return <div className="mx-auto max-w-7xl px-6 py-6 text-sm leading-6 text-black/75"><p><strong>UK launch enquiries only.</strong> Prices are indicative in GBP and include applicable taxes. No payment or reservation is taken. Final UK specifications, delivery charges and dates will be confirmed before sales open. Range figures are catalogue estimates, affected by terrain, rider and cargo weight, temperature, wind, assistance level, tyre pressure and battery condition.</p><p className="mt-2">UK road-use suitability and conformity evidence have not yet been verified. Connected features and accessories are subject to final UK specification. <a href="/uk/delivery" className="underline underline-offset-4">Delivery information</a> · <a href="/uk/returns-and-refunds" className="underline underline-offset-4">Returns and cancellation</a></p></div>;
}
export function UkProductInformation({ model }: { model: UkProductKey }) {
  const facts = UK_PRODUCT_FACTS[model];
  const rows = [
    ['Motor rated continuous power', model === 'fold' ? 'Not confirmed' : '250 W stated in catalogue; continuous rating needs verification'],
    ['Maximum assisted speed', model === 'fold' ? 'Not confirmed' : '25 km/h (15.5 mph) stated in catalogue; UK cut-off needs verification'],
    ['Battery voltage', facts.voltage || 'Not confirmed'],
    ['Battery capacity (Ah)', facts.ah || 'Not confirmed; pack label must be checked'],
    ['Battery energy (Wh)', facts.battery ? facts.battery + ' stated in catalogue; UK pack to be confirmed' : 'Not confirmed'],
    ['Estimated range', facts.range ? facts.range + ' catalogue estimate; not guaranteed' : 'Not confirmed'],
    ['Charging time', model === 'fold' ? 'Not confirmed' : 'Approximately 7 hours in catalogue; final charger and pack to be confirmed'],
    ['Bicycle weight', facts.weight || 'Not confirmed for UK configuration'],
    ['Maximum load', 'Not verified for UK configuration; do not rely on an assumed load rating'],
    ['Accessories', 'Rear rack, mudguards and phone holder proposed; final included equipment confirmed before purchase'],
    ['Manufacturer / responsible operator', 'UK enquiry contact: ' + UK_COMPANY.legalName + '. Manufacturer and applicable responsible economic operator details to be verified before sale.'],
  ];
  return <section id="uk-safety" className="uk-policy mx-auto max-w-[1180px] px-5 py-12 sm:px-8">
    <h2 className="text-2xl font-black tracking-tight sm:text-4xl">Specification and safe use</h2>
    <p className="mt-5">The figures below come from the existing product catalogue, rather than a verified final UK specification. No UK conformity, certification or road-legal status is claimed. Some earlier landing figures conflicted with this catalogue; the final battery pack and labels must be checked before sale.</p>
    <dl className="mt-6 grid gap-3 md:grid-cols-2">{rows.map(([label,value]) => <div key={label} className="rounded-2xl border border-black/15 bg-white p-5"><dt className="text-sm font-bold">{label}</dt><dd className="mt-2 text-sm leading-6 text-black/75">{value}</dd></div>)}</dl>
    <p className="mt-6 text-sm">Range depends on terrain, rider and cargo weight, temperature, wind, tyre pressure, assistance level and battery age. Charging time varies with temperature and starting charge. Do not use any unverified loading limit.</p>
    <h3 className="mt-8 text-xl font-black">Road use in Great Britain</h3><p className="mt-3">An EAPC must have usable pedals, a maximum continuous rated motor power of 250 W and assistance that cuts off at 15.5 mph (25 km/h), together with required markings. Throttle operation can require vehicle approval. Pedal operation, throttle behaviour, power rating, cut-off, manufacturer and power markings and required voltage/speed markings have not all been verified for these models. <a href="https://www.gov.uk/electric-bike-rules">Check the official rules</a> before relying on any road-use claim. Riders of EAPCs must be at least 14.</p>
    <p className="mt-3">Northern Ireland has a separate product safety and conformity framework in relevant areas. GB information alone does not establish suitability for Northern Ireland; supply there has not been confirmed.</p>
    <h3 className="mt-8 text-xl font-black">Lithium-ion battery care</h3><ul className="mt-3 list-disc space-y-2 pl-5"><li>Use only the charger and battery approved for the model, following the supplied instructions. Do not modify the battery or electrical system.</li><li>Charge while awake and present, on a firm surface away from combustible materials and escape routes. Do not charge overnight or cover the battery or charger.</li><li>Let a hot battery cool before charging. Store it dry, away from heat and direct sunlight, within the manufacturer’s specified temperature limits.</li><li>Stop using or charging damaged, swollen, leaking or unusually hot batteries, or batteries producing unusual smells or noises. Obtain specialist advice; do not send damaged batteries by ordinary post.</li><li>If a battery smokes or catches fire, leave, stay out and call 999. Do not attempt to fight the fire.</li></ul>
    <div className="mt-8 flex flex-wrap gap-5 text-sm font-bold"><a href="/uk/warranty">Two-year warranty plans and statutory rights</a><a href="/uk/delivery">Delivery information</a><a href="/uk/returns-and-refunds">Returns and refunds</a><a href="/uk/recycling">Recycling</a></div>
  </section>;
}
