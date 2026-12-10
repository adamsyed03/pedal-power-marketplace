// Public UK business configuration. Never put credentials or personal officer data here.
export const UK_COMPANY = Object.freeze({
  legalName: 'POGON LTD', tradingName: 'POGON', number: '17613323',
  jurisdiction: 'England and Wales',
  address: '71-75 Shelton Street, Covent Garden, London, WC2H 9JQ, United Kingdom',
  email: 'pogonmobility@gmail.com',
  telephone: null, vatNumber: null, tradingAddress: null, returnsAddress: null,
  whatsappNumber: null,
  companiesHouseEvidence: 'https://find-and-update.company-information.service.gov.uk/company/17613323/filing-history/MzU1ODc5MDQyN2FkaXF6a2N4/document',
  incorporationCheckedOn: '2026-12-10',
});
export const UK_OPERATIONS = Object.freeze({
  // The UK surface remains enquiry-only. These values require business evidence.
  salesOpen: false,
  deliveryRegions: null, deliveryChargeGbp: null, processingDays: null,
  deliveryDays: null, returnsTransportMaximumGbp: null,
  warrantyYears: 2,
  weeeRegistration: null, batteryRegistration: null, takeBackArrangements: null,
  gpsProvider: null, gpsRetention: null,
  enquiryRetentionMonths: null,
});
// Audit status, not activation switches. UK bootstraps independently keep providers off.
// Any future activation requires processor/transfer/retention review, updated notices
// and consent-gated loading, events and withdrawal handling.
export const UK_TRACKING = Object.freeze({ analytics: false, marketing: false });
export const UK_LEGAL_UPDATED = '2026-12-10';
export const UK_EMAIL_HREF = 'mailto:' + UK_COMPANY.email;
export const UK_DISCLOSURE = UK_COMPANY.legalName + ' is a company registered in ' + UK_COMPANY.jurisdiction + ' under company number ' + UK_COMPANY.number + '. Registered office: ' + UK_COMPANY.address + '.';
export const UK_LEGAL_LINKS = [
  ['terms-and-conditions', 'Terms and conditions'], ['privacy-policy', 'Privacy policy'],
  ['cookie-policy', 'Cookie policy'], ['returns-and-refunds', 'Returns and refunds'],
  ['delivery', 'Delivery'], ['warranty', 'Warranty'], ['recycling', 'Recycling'], ['contact', 'Contact'],
];
export function ukOrganisationData() {
  return { '@context': 'https://schema.org', '@type': 'Organization',
    '@id': 'https://ridepogon.com/uk#organization', name: UK_COMPANY.tradingName,
    legalName: UK_COMPANY.legalName, url: 'https://ridepogon.com/uk', email: UK_COMPANY.email,
    identifier: { '@type': 'PropertyValue', propertyID: 'Companies House', value: UK_COMPANY.number },
    address: { '@type': 'PostalAddress', streetAddress: '71-75 Shelton Street, Covent Garden',
      addressLocality: 'London', postalCode: 'WC2H 9JQ', addressCountry: 'GB' },
    ...(UK_COMPANY.telephone ? { telephone: UK_COMPANY.telephone } : {}),
    ...(UK_COMPANY.vatNumber ? { vatID: UK_COMPANY.vatNumber } : {}),
  };
}
