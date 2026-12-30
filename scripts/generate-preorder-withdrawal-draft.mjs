import PDFDocument from 'pdfkit';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

// Authored printable draft only. This does not reproduce or authenticate the
// unavailable official 82/2026 appendix, and must not change its verification gate.
const output = fileURLToPath(new URL('../public/legal/pogon-obrazac-za-odustanak-DRAFT.pdf', import.meta.url));
const assets = new URL('../api/_assets/', import.meta.url);
await mkdir(new URL('../public/legal/', import.meta.url), { recursive: true });
const document = new PDFDocument({
  size: 'A4', margins: { top: 38, left: 44, right: 44, bottom: 38 },
  bufferPages: true,
  info: {
    Title: 'Pogon - obrazac za odustanak - RADNI NACRT', Author: 'POGON MOBILITY DOO BEOGRAD',
    Subject: 'Autorski radni nacrt; nije potvrđen zvanični obrazac 82/2026',
    Creator: 'Pogon draft form generator', CreationDate: new Date('2026-12-30T12:00:00.000Z'),
    ModDate: new Date('2026-12-30T12:00:00.000Z'),
  },
});
document.registerFont('Regular', fileURLToPath(new URL('LiberationSans-Regular.ttf', assets)));
document.registerFont('Bold', fileURLToPath(new URL('LiberationSans-Bold.ttf', assets)));
const stream = createWriteStream(output);
const finished = new Promise((resolve, reject) => { stream.on('finish', resolve); stream.on('error', reject); document.on('error', reject); });
document.pipe(stream);
const left = 44, width = 507;
document.rect(left, 38, width, 37).fill('#fff1d6');
document.font('Bold').fontSize(11).fillColor('#613900').text('RADNI NACRT - NIJE ZVANIČNI OBRAZAC', left + 12, 50, { width: width - 24 });
document.font('Bold').fontSize(21).fillColor('#17211b').text('Izjava o odustanku od ugovora', left, 92, { width });
document.font('Regular').fontSize(10).fillColor('#465249').text('Pogon | Prodaja na daljinu ili izvan poslovnih prostorija', left, 120, { width });
document.moveTo(left, 144).lineTo(left + width, 144).strokeColor('#c8cec9').stroke();
document.font('Bold').fontSize(11).fillColor('#17211b').text('PODACI O TRGOVCU', left, 159, { width });
document.font('Regular').fontSize(10).text('POGON MOBILITY DOO BEOGRAD\nTemišvarska 25B, 11102 Beograd, Srbija\nPIB: 115472260 | Matični broj: 22162721\nTelefon: +381 63 15 05 003 | E-pošta: pogonmobility@gmail.com\nFaks: podatak nije naveden', left, 180, { width, lineGap: 3 });
document.font('Bold').fontSize(11).text('IZJAVA I PODACI POTROŠAČA', left, 271, { width });
document.font('Regular').fontSize(10.5).text('Ovim saopštavam trgovcu da odustajem od ugovora o kupovini niže navedene robe.', left, 293, { width, lineGap: 3 });
const field = (label, y, lines = 1, optional = false) => {
  document.font('Bold').fontSize(9.5).fillColor('#17211b').text(label, left, y, { width });
  if (optional) document.font('Regular').fontSize(9).fillColor('#465249').text('Nije obavezno: potrošač ne mora da navede razlog.', left, y + 14, { width });
  const start = y + (optional ? 42 : 29);
  for (let i = 0; i < lines; i++) document.moveTo(left, start + i * 24).lineTo(left + width, start + i * 24).strokeColor('#9da99f').lineWidth(0.6).stroke();
};
field('Roba / model i broj porudžbine (ako je poznat)', 331);
document.font('Bold').fontSize(9.5).fillColor('#17211b').text('Datum zaključenja ugovora', left, 380, { width: 238 });
document.text('Datum prijema robe (ako je primljena)', left + 269, 380, { width: 238 });
document.moveTo(left, 409).lineTo(left + 238, 409).strokeColor('#9da99f').stroke();
document.moveTo(left + 269, 409).lineTo(left + width, 409).stroke();
field('Ime i prezime potrošača', 430);
field('Adresa potrošača', 480);
field('Razlog za odustanak', 530, 2, true);
document.font('Bold').fontSize(9.5).fillColor('#17211b').text('Datum popunjavanja', left, 620, { width: 238 });
document.text('Svojeručni potpis', left + 269, 620, { width: 238 });
document.moveTo(left, 649).lineTo(left + 238, 649).strokeColor('#9da99f').stroke();
document.moveTo(left + 269, 649).lineTo(left + width, 649).stroke();
document.font('Regular').fontSize(9).fillColor('#465249').text('Potpis se upisuje ako izjavu dostavljate poštom ili faksom.', left + 269, 658, { width: 238, lineGap: 2 });
document.roundedRect(left, 706, width, 51, 5).fill('#f1f3ef');
document.font('Regular').fontSize(9.5).fillColor('#17211b').text('Izjavu možete poslati na pogonmobility@gmail.com ili poštom trgovcu na gornju adresu. Ovaj autorski nacrt nije potvrđena reprodukcija zvaničnog obrasca.', left + 12, 718, { width: width - 24, lineGap: 3 });
document.font('Regular').fontSize(8).fillColor('#5c665e').text('Verzija: pogon-draft-2026-12-30-1 | Dodatak pravilnika 82/2026 još nije potvrđen.', left, 779, { width, align: 'center', lineBreak: false });
const pageCount = document.bufferedPageRange().count;
if (pageCount !== 1) throw new Error(`Expected one page, generated ${pageCount}`);
document.end();
await finished;
const bytes = await readFile(output);
console.log(JSON.stringify({ output, pageCount, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }));
