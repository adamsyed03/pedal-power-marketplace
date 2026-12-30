import { preorderKnownFacts } from '../../lib/preorder-display.mjs';
import type { SiteLanguage } from '../../lib/productDetails';

export function PreorderKnownFacts({ facts, language = 'sr', deliveryMethod, balancePercent = 90, saved = false, className = '' }: { facts: unknown; language?: SiteLanguage; deliveryMethod?: string; balancePercent?: number; saved?: boolean; className?: string }) {
  const lines = preorderKnownFacts(facts, { language, deliveryMethod, balancePercent, saved });
  return lines.length ? <div className={`space-y-2 ${className}`} data-preorder-known-facts="true">{lines.map((line: string) => <p key={line}>{line}</p>)}</div> : null;
}
