import PDFDocument from 'pdfkit';
import { listEntriesBetween } from '../db';
import { localDate } from '../time';
import { summarise } from './summary';
import type { Entry, Profile } from '../types';

export interface MonthReport {
  month: string;
  from: string;
  to: string;
  income: number;
  expense: number;
  net: number;
  daysWorked: number;
  avgDailyNet: number;
  bestDay: { date: string; net: number } | null;
  byPlatform: Array<{ platform: string; amount: number }>;
  platesSold: number;
  cash: number;
  upi: number;
  daily: Array<{ date: string; net: number }>;
}

export function monthRange(month: string, today: string = localDate()): { from: string; to: string } {
  const [y, m] = month.split('-').map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const from = `${month}-01`;
  let to = `${month}-${String(last).padStart(2, '0')}`;
  if (to > today && from <= today) to = today;
  return { from, to };
}

export function buildMonthReport(entries: Entry[], month: string, today: string = localDate()): MonthReport {
  const { from, to } = monthRange(month, today);
  const s = summarise(entries, 'month', from, to);
  const worked = s.byDay.filter((d) => d.income > 0 || d.expense > 0);
  const best = worked.reduce<{ date: string; net: number } | null>(
    (acc, d) => (!acc || d.profit > acc.net ? { date: d.date, net: d.profit } : acc),
    null,
  );
  const platforms = new Map<string, number>();
  let platesSold = 0;
  let cash = 0;
  let upi = 0;
  for (const e of entries) {
    if (e.type !== 'income') continue;
    if (e.category === 'ride') platforms.set(e.platform ?? 'direct', (platforms.get(e.platform ?? 'direct') ?? 0) + e.amount);
    if (e.category === 'sale') platesSold += e.qty ?? 0;
    if (e.payment === 'upi') upi += e.amount;
    else cash += e.amount;
  }
  return {
    month,
    from,
    to,
    income: s.income,
    expense: s.expense,
    net: s.profit,
    daysWorked: worked.length,
    avgDailyNet: worked.length ? Math.round(s.profit / worked.length) : 0,
    bestDay: best,
    byPlatform: [...platforms.entries()].map(([platform, amount]) => ({ platform, amount })).sort((a, b) => b.amount - a.amount),
    platesSold,
    cash,
    upi,
    daily: s.byDay.map((d) => ({ date: d.date, net: d.profit })),
  };
}

const rs = (n: number) => `Rs. ${Math.round(n).toLocaleString('en-IN')}`;
const PLATFORM_LABEL: Record<string, string> = {
  uber: 'Uber',
  ola: 'Ola',
  rapido: 'Rapido',
  nammayatri: 'Namma Yatri',
  direct: 'Direct / street',
};

function monthLabel(month: string): string {
  const [y, m] = month.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, 15)).toLocaleString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
}

export function renderReportPdf(profile: Profile | null, report: MonthReport): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 50, info: { Title: 'Kamai Khata – Monthly Income Statement' } });
    const chunks: Buffer[] = [];
    doc.on('data', (c: Buffer) => chunks.push(c));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    const left = 50;
    const width = 495;

    doc.font('Helvetica-Bold').fontSize(18).fillColor('#111827').text('Kamai Khata – Monthly Income Statement', left, 50);
    doc.moveDown(0.6);
    doc.font('Helvetica').fontSize(10.5).fillColor('#374151');
    const role = profile?.role === 'vendor' ? 'Street food vendor' : profile?.role === 'driver' ? 'Auto-rickshaw driver' : '—';
    // Names are often spoken in Indic script; the built-in PDF font is Latin-only, so fall back gracefully.
    const name = profile?.name && /^[\x20-\x7E]+$/.test(profile.name) ? profile.name : profile?.name ? '(name recorded in local script)' : '—';
    const meta: Array<[string, string]> = [
      ['Name', name],
      ['Occupation', role],
      ['Statement period', `${monthLabel(report.month)} (${report.from} to ${report.to})`],
      ['Generated on', localDate()],
    ];
    for (const [k, v] of meta) {
      doc.font('Helvetica-Bold').text(`${k}: `, { continued: true }).font('Helvetica').text(v);
    }

    doc.moveDown(1);
    const rows: Array<[string, string]> = [
      ['Total income', rs(report.income)],
      ['Total expenses', rs(report.expense)],
      ['Net income', rs(report.net)],
      ['Days worked', String(report.daysWorked)],
      ['Average daily net', rs(report.avgDailyNet)],
      ['Best day', report.bestDay ? `${report.bestDay.date} (${rs(report.bestDay.net)})` : '—'],
    ];
    if (profile?.role === 'vendor') {
      rows.push(['Plates sold', String(Math.round(report.platesSold))]);
    } else {
      for (const p of report.byPlatform) rows.push([`Income via ${PLATFORM_LABEL[p.platform] ?? p.platform}`, rs(p.amount)]);
    }
    const totalPay = report.cash + report.upi || 1;
    rows.push(['Cash received', `${rs(report.cash)} (${Math.round((report.cash / totalPay) * 100)}%)`]);
    rows.push(['UPI received', `${rs(report.upi)} (${Math.round((report.upi / totalPay) * 100)}%)`]);

    let y = doc.y;
    const rowH = 20;
    doc.fontSize(10.5);
    rows.forEach(([k, v], i) => {
      if (i % 2 === 0) doc.rect(left, y, width, rowH).fill('#F3F4F6');
      doc.fillColor('#111827').font(k === 'Net income' ? 'Helvetica-Bold' : 'Helvetica');
      doc.text(k, left + 8, y + 5, { width: 260 });
      doc.text(v, left + 270, y + 5, { width: width - 278, align: 'right' });
      y += rowH;
    });

    // Daily net bar chart
    y += 24;
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#111827').text('Daily net income', left, y);
    y += 18;
    const chartH = 140;
    const days = report.daily;
    const maxAbs = Math.max(1, ...days.map((d) => Math.abs(d.net)));
    const hasNeg = days.some((d) => d.net < 0);
    const baseline = hasNeg ? y + chartH / 2 : y + chartH;
    const scale = (hasNeg ? chartH / 2 : chartH) / maxAbs;
    const slot = width / Math.max(days.length, 1);
    doc.rect(left, y, width, chartH).lineWidth(0.5).strokeColor('#D1D5DB').stroke();
    days.forEach((d, i) => {
      const h = Math.abs(d.net) * scale;
      if (h <= 0) return;
      const x = left + i * slot + slot * 0.15;
      const w = slot * 0.7;
      doc.rect(x, d.net >= 0 ? baseline - h : baseline, w, h).fill(d.net >= 0 ? '#16A34A' : '#DC2626');
    });
    doc.moveTo(left, baseline).lineTo(left + width, baseline).lineWidth(0.5).strokeColor('#6B7280').stroke();
    doc.font('Helvetica').fontSize(8).fillColor('#6B7280');
    if (days.length) {
      doc.text(days[0].date.slice(5), left, y + chartH + 4);
      doc.text(days[days.length - 1].date.slice(5), left + width - 40, y + chartH + 4, { width: 40, align: 'right' });
    }
    doc.text(`max ${rs(maxAbs)}`, left + width / 2 - 40, y + chartH + 4, { width: 80, align: 'center' });

    doc
      .font('Helvetica-Oblique')
      .fontSize(9)
      .fillColor('#4B5563')
      .text('Self-recorded by voice in Kamai Khata. Entries can be verified on request.', left, 780, {
        width,
        align: 'center',
      });
    doc.end();
  });
}

export async function generateReport(deviceId: string, profile: Profile | null, month: string): Promise<Buffer> {
  const { from, to } = monthRange(month);
  const entries = listEntriesBetween(deviceId, from, to);
  return renderReportPdf(profile, buildMonthReport(entries, month));
}
