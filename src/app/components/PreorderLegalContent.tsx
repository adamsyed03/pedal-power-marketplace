import type { SiteLanguage } from '../../lib/productDetails';
import { getPreorderLegal } from '../../lib/preorder-legal.mjs';
import { PREORDER_POLICY } from '../../lib/preorder-policy.mjs';

const headings = {
  sr: { terms: 'Uslovi prednarudžbine', withdrawal: 'Obaveštenje o odustanku', refunds: 'Povraćaj sredstava', delivery: 'Kašnjenje isporuke', conformity: 'Zakonska prava zbog nesaobraznosti', returns: 'Troškovi vraćanja', privacy: 'Obrada podataka', form: 'Zvanični obrazac za odustanak', unavailable: 'Zvanični obrazac nije potvrđen. Nova plaćanja prednarudžbina nisu dostupna dok dokumentacija ne bude potvrđena.' },
  en: { terms: 'Preorder terms', withdrawal: 'Withdrawal notice', refunds: 'Refunds', delivery: 'Late delivery', conformity: 'Statutory conformity rights', returns: 'Return costs', privacy: 'Data processing', form: 'Official withdrawal form', unavailable: 'The official form has not been verified. New preorder payments remain unavailable until the documentation is confirmed.' },
  ru: { terms: 'Условия предзаказа', withdrawal: 'Уведомление об отказе', refunds: 'Возврат денежных средств', delivery: 'Задержка доставки', conformity: 'Законные права при несоответствии товара', returns: 'Расходы на возврат', privacy: 'Обработка данных', form: 'Официальная форма отказа', unavailable: 'Официальная форма не подтверждена. Новые платежи по предзаказам недоступны до подтверждения документации.' },
};
const unverifiedFormHeading = { sr: 'Obrazac — verzija čeka proveru', en: 'Withdrawal form — version awaiting verification', ru: 'Форма отказа — версия ожидает проверки' };

export function PreorderLegalContent({ language = 'sr', sections = ['terms', 'withdrawal', 'refunds', 'delivery', 'conformity', 'returns', 'privacy', 'form'] }: { language?: SiteLanguage; sections?: Array<'terms' | 'withdrawal' | 'refunds' | 'delivery' | 'conformity' | 'returns' | 'privacy' | 'form'> }) {
  const legal = getPreorderLegal(language);
  const t = headings[language];
  const bodies = { terms: legal.termsText, withdrawal: legal.withdrawalNoticeText, refunds: legal.refundText, delivery: legal.lateDeliveryText, conformity: legal.conformityText, returns: legal.returnCostText, privacy: legal.privacyText };
  return <div className="space-y-7">
    <p className="rounded-xl border border-black/20 bg-black/[0.03] p-4 text-sm font-bold text-black">{legal.draftLabel}</p>
    {sections.map((section) => <section key={section} id={section === 'conformity' ? 'saobraznost' : section === 'withdrawal' ? 'pravo-na-odustanak' : section === 'form' ? 'obrazac-za-odustanak' : undefined} className="scroll-mt-6">
      <h2 className="text-2xl font-black text-black">{section === 'form' && !PREORDER_POLICY.withdrawalForm.verified ? unverifiedFormHeading[language] : t[section]}</h2>
      {section === 'form' ? PREORDER_POLICY.withdrawalForm.verified && legal.withdrawalFormUrl ? <a className="mt-3 inline-block font-bold underline" href={legal.withdrawalFormUrl}>{t.form}</a> : <p className="mt-3 text-sm leading-7 text-black/70">{t.unavailable}</p> : <p className="mt-3 whitespace-pre-line leading-7 text-black/70">{bodies[section]}</p>}
    </section>)}
  </div>;
}
