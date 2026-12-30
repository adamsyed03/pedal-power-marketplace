import { FormEvent, useCallback, useEffect, useState } from 'react';
import { Lead } from '../../lib/supabase';
import { isProductAvailable, products } from '../../lib/products';

type Task = { id: string; order_id: string | null; title: string; kind: string; due_on: string; status: string; amount_rsd: number | null; receipt_number?: string; verification_url?: string; details: Record<string, unknown> };
type Withdrawal = { id: string; submitted_order_number: string; email: string; message: string; received_at: string; refund_due_on: string; acknowledgment_status: string };
const field = 'mt-1 w-full rounded-lg border border-black/20 bg-white px-3 py-2 text-sm';
const button = 'rounded-full bg-black px-5 py-2.5 text-sm font-bold text-white disabled:opacity-40';

export function PreorderOperationsPanel({ getToken, leads }: { getToken: () => Promise<string>; leads: Lead[] }) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [withdrawals, setWithdrawals] = useState<Withdrawal[]>([]);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [taskId, setTaskId] = useState('');
  const [model, setModel] = useState('core');
  const [leadId, setLeadId] = useState('');
  const [eventKind, setEventKind] = useState('DELIVERED');
  const selectedProduct = products.find(product => product.key === model);
  const isPreorder = selectedProduct?.category === 'bike' && !isProductAvailable(selectedProduct);
  const checkoutUrl = `https://ridepogon.com/checkout?model=${model}${isPreorder ? '&preorder=1' : ''}`;
  const whatsappText = `Informacije i uslovi za ${isPreorder ? 'prednarudžbinu' : 'porudžbinu'}: ${checkoutUrl}`;
  const lead = leads.find(item => item.id === leadId);
  const whatsappNumber = (lead?.phone || '').replace(/\D/g, '');
  const api = useCallback(async (body?: Record<string, unknown>) => {
    const response = await fetch(body ? '/api/admin/orders' : '/api/admin/orders?action=workflow', {
      method: body ? 'POST' : 'GET', cache: 'no-store', headers: { Authorization: `Bearer ${await getToken()}`, 'Content-Type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Radnja nije uspela.');
    return result;
  }, [getToken]);
  const refresh = useCallback(async () => {
    try { const result = await api(); setTasks(result.tasks || []); setWithdrawals(result.withdrawals || []); setError(''); }
    catch { setError('Evidencija prednarudžbina nije dostupna. Proverite API i primenu pregledane migracije.'); }
  }, [api]);
  useEffect(() => { void refresh(); }, [refresh]);
  const perform = async (body: Record<string, unknown>) => {
    setBusy(true); setMessage(''); setError('');
    try {
      const result = await api(body);
      await refresh();
      if (Number(result.failures || 0) > 0) setError(`Obrada ima ${result.failures} neuspešnih stavki. Proverite otvorene zadatke i ponovite obradu.`);
      setMessage(result.budgetExhausted ? 'Obrada je pauzirana pre isteka vremena funkcije. Preostale stavke čekaju sledeći ciklus.' : body.action === 'retry' ? `Proverene potvrde: ${result.confirmationsChecked || 0}; poslate: ${result.confirmationsSent || 0}.` : 'Evidencija je sačuvana.');
    }
    catch (cause) { setError(cause instanceof Error ? cause.message : 'Radnja nije uspela.'); }
    finally { setBusy(false); }
  };
  const receipt = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    void perform({ action: 'receipt', taskId, receiptNumber: data.get('receiptNumber'), verificationUrl: data.get('verificationUrl'), deliveryMethod: data.get('deliveryMethod'), sentConfirmed: data.get('sentConfirmed') === 'on' });
  };
  const recordEvent = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    void perform({ action: 'event', kind: eventKind, orderId: data.get('orderId'), deliveryConfirmed: data.get('confirmed') === 'on', refundConfirmed: data.get('confirmed') === 'on', terminationConfirmed: data.get('confirmed') === 'on', buyerAgreed: data.get('confirmed') === 'on', newDeliveryDate: data.get('newDeliveryDate'), agreementEvidence: data.get('evidence'), refundReference: data.get('evidence') });
  };
  const fiscalTasks = tasks.filter(task => task.status === 'OPEN' && ['ADVANCE_SALE','SALE','ADVANCE_REFUND','SALE_REFUND'].includes(task.kind));
  const reviewTasks = tasks.filter(task => task.status === 'OPEN' && !['ADVANCE_SALE','SALE','ADVANCE_REFUND','SALE_REFUND'].includes(task.kind));
  const selectedTask = fiscalTasks.find(task => task.id === taskId);
  return <section className="ph-mask ph-no-capture mt-7 rounded-3xl border border-black/10 bg-white p-5 sm:p-6" aria-labelledby="preorder-operations-title">
    <div className="flex flex-wrap items-center justify-between gap-4"><h2 id="preorder-operations-title" className="text-xl font-black">Prednarudžbine: dokumenti i fiskalni zadaci</h2><button className={button} type="button" disabled={busy} onClick={() => void perform({ action: 'retry' })}>Ponovi nedostavljene potvrde</button></div>
    <p className="mt-2 text-sm text-black/60">Ovde se evidentiraju stvarno izdati i dostavljeni fiskalni računi, isporuke, saglasnosti o novom roku i već izvršeni povraćaji. Sistem ne izdaje fiskalni račun i ne vraća novac.</p>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
    {message && <p role="status" className="mt-4 text-sm text-green-800">{message}</p>}
    <div className="mt-5 space-y-3">{tasks.filter(task => task.status === 'OPEN').map(task => <article key={task.id} className="rounded-xl border border-black/15 p-4"><p className="font-bold">{task.title}</p><p className="mt-1 break-all text-xs text-black/60">{task.order_id || 'Potrebna provera podataka'} · rok {task.due_on}{task.amount_rsd != null ? ` · ${task.amount_rsd.toLocaleString('sr-RS')} RSD` : ''}</p>{Boolean(task.details.advanceReceiptNumber) && <p className="mt-1 text-xs">Referentni avansni račun: {String(task.details.advanceReceiptNumber)}</p>}{Boolean(task.details.originalReceiptNumber) && <p className="mt-1 text-xs">Originalni račun za refundaciju: {String(task.details.originalReceiptNumber)}</p>}{task.details.receiptReferenceNeedsReview === true && <p className="mt-1 text-xs font-bold text-amber-800">Proveriti originalni fiskalni račun pre izdavanja refundacije.</p>}{fiscalTasks.some(item => item.id === task.id) && <button type="button" className="mt-2 text-sm font-bold underline" onClick={() => setTaskId(task.id)}>Unesi izdat račun</button>}</article>)}</div>
    <div className="mt-8 grid gap-8 lg:grid-cols-2">
      <form onSubmit={receipt} className="space-y-3 rounded-xl bg-black/[0.03] p-4"><h3 className="font-black">Evidentiraj fiskalni račun</h3><label className="block text-sm">Zadatak<select required className={field} value={taskId} onChange={event => setTaskId(event.target.value)}><option value="">Izaberite</option>{fiscalTasks.map(task => <option key={task.id} value={task.id}>{task.order_id} · {task.title}</option>)}</select></label><label className="block text-sm">Broj fiskalnog računa<input required name="receiptNumber" maxLength={120} className={field} /></label><label className="block text-sm">HTTPS link za proveru<input required name="verificationUrl" type="url" className={field} /></label><label className="block text-sm">Način dostave<select name="deliveryMethod" className={field}><option value="printed">Štampani račun</option>{selectedTask?.details.fiscalEmailConsent === true && <option value="email">Elektronska pošta — saglasnost postoji</option>}</select></label><label className="flex gap-2 text-sm"><input required type="checkbox" name="sentConfirmed" />Potvrđujem da je račun stvarno izdat i već dostavljen navedenim putem.</label><button disabled={busy || !taskId} className={button}>Sačuvaj evidenciju računa</button></form>
      <form onSubmit={recordEvent} className="space-y-3 rounded-xl bg-black/[0.03] p-4"><h3 className="font-black">Evidentiraj događaj</h3><label className="block text-sm">Broj porudžbine<input required name="orderId" pattern="PGN-[0-9]{4}-[A-F0-9]{16}" className={field} /></label><label className="block text-sm">Događaj<select className={field} value={eventKind} onChange={event => setEventKind(event.target.value)}><option value="DELIVERED">Bicikl isporučen</option><option value="REFUNDED">Povraćaj stvarno izvršen</option><option value="DELIVERY_DATE_AGREED">Kupac pristao na novi datum</option><option value="NON_DELIVERY_TERMINATED">Ugovor prestao zbog neisporuke</option></select></label>{eventKind === 'DELIVERY_DATE_AGREED' && <label className="block text-sm">Novi najkasniji datum<input type="date" required name="newDeliveryDate" className={field} /></label>}{['REFUNDED','DELIVERY_DATE_AGREED'].includes(eventKind) && <label className="block text-sm">{eventKind === 'REFUNDED' ? 'Referenca izvršenog povraćaja' : 'Dokaz izričitog pristanka kupca (sadržaj, datum i kanal)'}<textarea required name="evidence" maxLength={4000} className={field} /></label>}<label className="flex gap-2 text-sm"><input required name="confirmed" type="checkbox" />Potvrđujem događaj i, za novi datum, izričit pristanak kupca. Ova radnja ne izvršava naplatu ili povraćaj.</label><button disabled={busy} className={button}>Sačuvaj događaj</button></form>
    </div>
    <div className="mt-8"><h3 className="font-black">Primljeni odustanci</h3>{withdrawals.map(item => <details key={item.id} className="mt-3 rounded-lg border border-black/15 p-3"><summary className="cursor-pointer text-sm font-bold">{item.submitted_order_number} · rok {item.refund_due_on} · potvrda {item.acknowledgment_status}</summary><p className="mt-2 break-all text-sm">{item.email} · {new Date(item.received_at).toLocaleString('sr-RS', { timeZone: 'Europe/Belgrade' })} (Europe/Belgrade)</p><p className="mt-2 whitespace-pre-wrap text-sm">{item.message}</p></details>)}</div>
    {reviewTasks.length > 0 && <form className="mt-6 space-y-3 rounded-xl border border-black/15 p-4" onSubmit={event => { event.preventDefault(); const data = new FormData(event.currentTarget); void perform({ action: 'complete-review', taskId: data.get('reviewTaskId'), resolution: data.get('resolution'), completedConfirmed: data.get('completedConfirmed') === 'on' }); }}><h3 className="font-black">Završi obrađeni zadatak</h3><label className="block text-sm">Zadatak<select required name="reviewTaskId" className={field}><option value="">Izaberite</option>{reviewTasks.map(task => <option key={task.id} value={task.id}>{task.order_id || 'Provera'} · {task.title}</option>)}</select></label><label className="block text-sm">Dokaz i način rešavanja<textarea required name="resolution" maxLength={4000} className={field} /></label><label className="flex gap-2 text-sm"><input required name="completedConfirmed" type="checkbox" />Zadatak je stvarno obrađen. Za povraćaj povezane porudžbine prethodno mora biti sačuvan događaj izvršene refundacije.</label><button className={button} disabled={busy}>Označi obrađeno</button></form>}
    <div className="mt-8 border-t border-black/10 pt-6"><h3 className="font-black">Pošalji kontaktu isti postupak naručivanja</h3><p className="mt-2 text-sm text-black/60">Kontakt nije plaćena porudžbina i ne stvara obavezu plaćanja. Kupac bira i prihvata uslove u redovnom postupku.</p><div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm">Model<select className={field} value={model} onChange={event => setModel(event.target.value)}><option value="core">Core</option><option value="cargo">Cargo</option><option value="glide">Glide</option></select></label><label className="text-sm">Kontakt<select className={field} value={leadId} onChange={event => setLeadId(event.target.value)}><option value="">Izaberite kontakt</option>{leads.map(item => <option key={item.id} value={item.id}>{item.name || item.phone}</option>)}</select></label></div><p className="mt-3 break-all text-sm"><a href={checkoutUrl} target="_blank" rel="noreferrer" className="underline">{checkoutUrl}</a></p><div className="mt-3 flex flex-wrap gap-3"><button type="button" className={button} onClick={() => void navigator.clipboard.writeText(checkoutUrl).then(() => setMessage('Link je kopiran.')).catch(() => setError('Kopirajte prikazani link.'))}>Kopiraj link</button>{whatsappNumber && <a className={button} target="_blank" rel="noreferrer" href={`https://wa.me/${whatsappNumber}?text=${encodeURIComponent(whatsappText)}`}>Otvori WhatsApp poruku</a>}</div></div>
  </section>;
}
