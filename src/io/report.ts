/**
 * PDF calculation sheet: title block, drawings, the working in three columns and the bar
 * schedule — the same sheet as on screen, laid out for A4.
 */
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { RowInput } from 'jspdf-autotable';
import { fix, num, scheduleWeight } from '../is456';
import { describe } from '../model/project';
import type { Design, Project } from '../model/project';
import { MARK, VERDICT, provisions, schedule, scheduleNote } from '../ui/summary';

export interface Figure {
  /** PNG data URL. */
  dataUrl: string;
  width: number;
  height: number;
}

export interface ReportInput {
  project: Project;
  design: Design;
  figures?: Figure[];
  date?: Date;
}

type Rgb = [number, number, number];
// The screen's palette (src/ui/styles.css). The paper is white, as in the print stylesheet.
const PAPER: Rgb = [255, 255, 255];
const INK: Rgb = [43, 38, 32];
const SOFT: Rgb = [85, 76, 64];
const MUTED: Rgb = [111, 101, 87];
const INK_RULE: Rgb = [109, 100, 87];
const HAIR: Rgb = [222, 216, 205];
const RUST: Rgb = [161, 63, 25];
const MARGIN: Rgb = [212, 160, 138];
const STATUS: Record<'ok' | 'warn' | 'fail', Rgb> = {
  ok: [76, 91, 35],
  warn: [133, 89, 10],
  fail: RUST,
};

const PAGE_W = 210;
const PAGE_H = 297;
const M = 14;

/**
 * The built-in PDF fonts cover Latin-1 only, so symbols used on screen are written out. The
 * result reads like a typed calculation: "tau_v <= tau_c", "3-20 dia".
 */
export function pdfText(text: string): string {
  const map: Record<string, string> = {
    φ: ' dia',
    τ: 'tau_',
    ε: 'eps_',
    α: 'alpha_',
    β: 'beta',
    γ: 'gamma',
    π: 'pi',
    '√': 'sqrt ',
    '≤': '<=',
    '≥': '>=',
    '−': '-',
    '–': '-',
    '—': '-',
    '′': "'",
    '⁻': '-',
    '⁺': '+',
    '⁶': '^6',
    '⁴': '^4',
    '✓': 'OK',
    '✗': 'X',
    '●': '',
    '○': '',
    '…': '...',
  };
  return text
    .replace(/[^\n\x20-\x7e\xa0-\xff]/g, (ch) => map[ch] ?? '?')
    .replace(/tau_ /g, 'tau ')
    .replace(/ {2,}/g, ' ');
}

/** Corners of a rectangle of size w × h centred on (cx, cy), turned by `deg` (anticlockwise). */
function turned(
  cx: number,
  cy: number,
  w: number,
  h: number,
  deg: number,
): Array<[number, number]> {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [
    [-w / 2, -h / 2],
    [w / 2, -h / 2],
    [w / 2, h / 2],
    [-w / 2, h / 2],
  ].map(([x, y]) => [cx + x * c + y * s, cy - x * s + y * c]);
}

function outline(doc: jsPDF, points: Array<[number, number]>): void {
  points.forEach((p, k) => {
    const q = points[(k + 1) % points.length];
    doc.line(p[0], p[1], q[0], q[1]);
  });
}

/** Builds the calculation sheet and returns the jsPDF document. */
export function buildReport({
  project,
  design,
  figures = [],
  date = new Date(),
}: ReportInput): jsPDF {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const { sections, checks, status } = design.result;
  const width = PAGE_W - 2 * M;
  const paintPage = () => {
    doc.setFillColor(...PAPER);
    doc.rect(0, 0, PAGE_W, PAGE_H, 'F');
  };
  paintPage();

  // ---- Title block: a heavy frame with a hairline frame outside it, as on the screen ----
  const brandW = 34;
  const rowH = 11.5;
  const x0 = M + 1;
  const y0 = M + 1;
  const w0 = width - 2;
  doc.setDrawColor(...INK);
  doc.setLineWidth(0.15);
  doc.rect(M, M, width, 2 * rowH + 2);
  doc.setLineWidth(0.45);
  doc.rect(x0, y0, w0, 2 * rowH);
  doc.setLineWidth(0.18);
  const right = x0 + w0;
  const cols = [x0 + brandW, x0 + brandW + 0.38 * (w0 - brandW), right - 52, right - 26];
  doc.line(cols[0], y0, cols[0], y0 + 2 * rowH);
  doc.line(cols[0], y0 + rowH, right, y0 + rowH);
  doc.line(cols[2], y0, cols[2], y0 + 2 * rowH);
  doc.line(cols[3], y0, cols[3], y0 + 2 * rowH);
  doc.line(cols[1], y0 + rowH, cols[1], y0 + 2 * rowH);
  const cell = (
    x: number,
    x2: number,
    row: number,
    label: string,
    value: string,
    heading = false,
  ) => {
    const y = y0 + row * rowH;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6);
    doc.setTextColor(...MUTED);
    doc.text(label, x + 2.4, y + 3.6);
    doc.setTextColor(...INK);
    doc.setFont('times', heading ? 'bold' : 'normal');
    doc.setFontSize(heading ? 11.5 : 9);
    const lines = doc.splitTextToSize(pdfText(value), x2 - x - 4.8) as string[];
    doc.text(lines[0] ?? '', x + 2.4, y + 8.6);
  };
  // The office mark: a beam section with three bars.
  doc.setLineWidth(0.5);
  doc.rect(x0 + 4, y0 + 7, 5, 6.2);
  doc.setFillColor(...INK);
  for (const dx of [1.3, 2.5, 3.7]) doc.circle(x0 + 4 + dx, y0 + 11.6, 0.5, 'F');
  doc.setFont('times', 'bold');
  doc.setFontSize(12);
  doc.text('RCForge', x0 + 11.5, y0 + 10.6);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6);
  doc.setTextColor(...MUTED);
  doc.text('Calculation sheet', x0 + 11.5, y0 + 14);
  cell(cols[0], cols[2], 0, 'Job', project.title, true);
  cell(cols[2], cols[3], 0, 'Code', 'IS 456 : 2000');
  // The sheet count is written in once the length of the working is known (see the footers).
  cell(cols[3], right, 0, 'Sheet', '');
  cell(cols[0], cols[1], 1, 'Element', describe(project));
  cell(cols[1], cols[2], 1, 'Prepared by', project.author || '-');
  cell(cols[2], cols[3], 1, 'Date', date.toISOString().slice(0, 10));
  cell(cols[3], right, 1, 'Result', VERDICT[status]);
  let y = M + 2 * rowH + 8;

  // ---- Drawings on the left, the stamp, provisions and checks on the right ----
  const leftW = width * 0.5;
  let figureBottom = y;
  for (const figure of figures) {
    const w = Math.min(leftW - 4, 88);
    const h = (w * figure.height) / figure.width;
    if (figureBottom + h > PAGE_H - M - 30) break;
    doc.addImage(figure.dataUrl, 'PNG', M + 2, figureBottom, w, h);
    figureBottom += h + 3;
  }
  const rx = M + leftW + 6;
  const tableW = width - leftW - 6;

  // The rubber stamp, turned a few degrees, with a hairline ring outside the heavy one.
  const sx = rx + 21;
  const sy = y + 7;
  doc.setDrawColor(...STATUS[status]);
  doc.setTextColor(...STATUS[status]);
  doc.setLineWidth(0.7);
  outline(doc, turned(sx, sy, 36, 12, 3));
  doc.setLineWidth(0.25);
  outline(doc, turned(sx, sy, 38.4, 14.4, 3));
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(VERDICT[status], sx, sy + 1.2, { align: 'center', angle: 3, charSpace: 1.6 });
  doc.setFontSize(5.2);
  doc.text('IS 456 : 2000', sx + 0.2, sy + 4.4, { align: 'center', angle: 3, charSpace: 0.6 });
  doc.setTextColor(...INK);

  const heading = (text: string, at: number) => {
    doc.setFont('times', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...INK);
    doc.text(text, rx, at);
  };
  heading('Provide', y + 20);
  autoTable(doc, {
    startY: y + 22,
    margin: { left: rx, right: M },
    tableWidth: tableW,
    theme: 'plain',
    styles: {
      font: 'helvetica',
      fontSize: 7.6,
      cellPadding: { top: 1.3, bottom: 1.3, left: 0, right: 0 },
      textColor: SOFT,
      lineColor: HAIR,
      lineWidth: { bottom: 0.15 },
    },
    columnStyles: { 1: { halign: 'right', font: 'times', fontStyle: 'bold', textColor: INK } },
    body: provisions(design).map(([label, value]) => [pdfText(label), pdfText(value)]),
  });
  const lastY = () =>
    (doc as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? y;
  heading('Checks', lastY() + 6);
  autoTable(doc, {
    startY: lastY() + 8,
    margin: { left: rx, right: M },
    tableWidth: tableW,
    theme: 'plain',
    styles: {
      font: 'times',
      fontSize: 7.6,
      cellPadding: { top: 1.1, bottom: 1.1, left: 0, right: 1 },
      textColor: SOFT,
      lineColor: HAIR,
      lineWidth: { bottom: 0.15 },
    },
    columnStyles: {
      0: { cellWidth: 7, font: 'helvetica', fontStyle: 'bold' },
      1: { cellWidth: 25, font: 'helvetica', fontStyle: 'bold', textColor: INK },
    },
    body: checks.map((c) => [
      { content: pdfText(MARK[c.status]), styles: { textColor: STATUS[c.status] } },
      c.name,
      pdfText(c.detail),
    ]),
  });
  y = Math.max(figureBottom, lastY()) + 8;

  // ---- The working: clause in the margin, the working, the figure carried forward ----
  const body: RowInput[] = [];
  const headings = new Map<RowInput, { n: number; title: string }>();
  const titles = new Map<RowInput, { title: string; lines: string }>();
  sections.forEach((section, s) => {
    const row: RowInput = [
      {
        content: `${s + 1}   ${pdfText(section.title)}`,
        colSpan: 3,
        styles: {
          font: 'times',
          fontStyle: 'bold',
          fontSize: 10.5,
          textColor: INK,
          cellPadding: { top: 4.2, bottom: 1.6, left: 0.8, right: 2 },
          lineWidth: { bottom: 0.25 },
          lineColor: INK_RULE,
        },
      },
    ];
    headings.set(row, { n: s + 1, title: pdfText(section.title) });
    body.push(row);
    for (const step of section.steps) {
      const title = pdfText(step.title);
      const lines = pdfText(step.lines.join('\n'));
      const stepRow: RowInput = [
        pdfText(step.ref ?? ''),
        lines ? `${title}\n${lines}` : title,
        {
          content: pdfText(step.output ?? ''),
          styles: step.status ? { textColor: STATUS[step.status] } : {},
        },
      ];
      titles.set(stepRow, { title, lines });
      body.push(stepRow);
    }
  });
  const LINE = 8 * 1.15 * 0.3528; // one line of 8 pt type, in mm
  autoTable(doc, {
    startY: y,
    margin: { left: M, right: M, bottom: M + 6 },
    head: [['Reference', 'Calculations', 'Output']],
    body,
    rowPageBreak: 'avoid',
    willDrawPage: (data) => {
      if (data.pageNumber > 1) paintPage();
    },
    theme: 'plain',
    styles: {
      font: 'times',
      fontSize: 8,
      cellPadding: { top: 1.7, bottom: 1.7, left: 2.4, right: 2 },
      textColor: SOFT,
      lineColor: HAIR,
      lineWidth: { bottom: 0.12 },
      overflow: 'linebreak',
    },
    headStyles: {
      font: 'helvetica',
      fontStyle: 'bold',
      fontSize: 6.6,
      textColor: SOFT,
      lineColor: INK,
      lineWidth: { top: 0.4, bottom: 0.2 },
    },
    columnStyles: {
      0: {
        cellWidth: 27,
        font: 'helvetica',
        fontSize: 6.8,
        textColor: MUTED,
        cellPadding: { top: 2, bottom: 1.7, left: 0.8, right: 2.4 },
      },
      2: { cellWidth: 48, fontStyle: 'bold', textColor: INK },
    },
    // Headings and step titles are drawn by hand below, so autoTable only measures them.
    willDrawCell: (data) => {
      if (data.section !== 'body') return;
      if (headings.has(data.row.raw as RowInput)) data.cell.text = [];
      if (data.column.index === 1 && titles.has(data.row.raw as RowInput)) data.cell.text = [];
    },
    didDrawCell: (data) => {
      if (data.section !== 'body') return;
      const { cell } = data;
      const heading = headings.get(data.row.raw as RowInput);
      if (heading) {
        const top = cell.y + cell.height - 2.1;
        doc.setFont('times', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(...RUST);
        doc.text(String(heading.n), cell.x + 0.8, top);
        doc.setTextColor(...INK);
        doc.text(heading.title, cell.x + 7, top);
        return;
      }
      if (data.column.index === 0) {
        // The doubled rust margin rule of a calculation pad.
        const x = cell.x + cell.width;
        doc.setDrawColor(...MARGIN);
        doc.setLineWidth(0.15);
        doc.line(x - 0.5, cell.y, x - 0.5, cell.y + cell.height);
        doc.line(x + 0.1, cell.y, x + 0.1, cell.y + cell.height);
      }
      if (data.column.index === 2) {
        doc.setDrawColor(...HAIR);
        doc.setLineWidth(0.12);
        doc.line(cell.x, cell.y, cell.x, cell.y + cell.height);
      }
      const step = titles.get(data.row.raw as RowInput);
      if (step && data.column.index === 1) {
        const width = cell.width - 4.4;
        let at = cell.y + 1.7 + LINE * 0.78;
        doc.setFontSize(8);
        doc.setFont('times', 'bold');
        doc.setTextColor(...INK);
        for (const line of doc.splitTextToSize(step.title, width) as string[]) {
          doc.text(line, cell.x + 2.4, at);
          at += LINE;
        }
        doc.setFont('times', 'normal');
        doc.setTextColor(...SOFT);
        for (const line of doc.splitTextToSize(step.lines, width) as string[]) {
          doc.text(line, cell.x + 2.4, at);
          at += LINE;
        }
      }
    },
  });

  // ---- Bar bending schedule ----
  const bars = schedule(design);
  let sy0 = lastY() + 9;
  if (sy0 > PAGE_H - M - 40) {
    doc.addPage();
    paintPage();
    sy0 = M + 6;
  }
  doc.setFont('times', 'bold');
  doc.setFontSize(10.5);
  doc.setTextColor(...RUST);
  doc.text(String(sections.length + 1), M + 0.8, sy0);
  doc.setTextColor(...INK);
  doc.text('Bar bending schedule', M + 7, sy0);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(6.6);
  doc.setTextColor(...MUTED);
  doc.text('Indicative', M + 7 + doc.getTextWidth('Bar bending schedule') * (10.5 / 6.6) + 3, sy0);
  autoTable(doc, {
    startY: sy0 + 3,
    margin: { left: M, right: M, bottom: M + 6 },
    head: [['Mark', 'Description', 'Bar', 'No.', 'Length, mm', 'Total, m', 'Weight, kg']],
    willDrawPage: (data) => {
      if (data.pageNumber > 1) paintPage();
    },
    body: [
      ...bars.map((r) => [
        r.mark,
        pdfText(r.description),
        `${r.diameter} dia`,
        String(r.count),
        String(r.length),
        fix(r.total, 1),
        fix(r.weight, 1),
      ]),
      [
        '',
        {
          content: pdfText(scheduleNote(design)),
          colSpan: 5,
          styles: { font: 'helvetica', fontSize: 6.6, textColor: MUTED },
        },
        { content: num(scheduleWeight(bars)), styles: { fontStyle: 'bold', textColor: INK } },
      ],
    ],
    theme: 'plain',
    styles: {
      font: 'times',
      fontSize: 8,
      cellPadding: { top: 1.6, bottom: 1.6, left: 2, right: 2 },
      textColor: INK,
      lineColor: HAIR,
      lineWidth: { bottom: 0.12 },
    },
    headStyles: {
      font: 'helvetica',
      fontStyle: 'bold',
      fontSize: 6.6,
      textColor: SOFT,
      lineColor: INK,
      lineWidth: { top: 0.4, bottom: 0.2 },
    },
    columnStyles: {
      0: { cellWidth: 14, textColor: MUTED },
      2: { halign: 'right' },
      3: { halign: 'right' },
      4: { halign: 'right' },
      5: { halign: 'right' },
      6: { halign: 'right' },
    },
  });

  // ---- Footers ----
  const pages = doc.getNumberOfPages();
  doc.setPage(1);
  doc.setFont('times', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(...INK);
  doc.text(`1 of ${pages}`, cols[3] + 2.4, y0 + 8.6);
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...INK_RULE);
    doc.setLineWidth(0.15);
    doc.line(M, PAGE_H - 11.5, PAGE_W - M, PAGE_H - 11.5);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...MUTED);
    doc.text(
      'Limit state design to IS 456 : 2000. A learning tool: have every design checked by a qualified engineer.',
      M,
      PAGE_H - 8,
    );
    doc.text(`Sheet ${p} of ${pages}`, PAGE_W - M, PAGE_H - 8, { align: 'right' });
  }
  return doc;
}

export function reportFileName(project: Project): string {
  const slug = project.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${slug || 'rcforge'}-${project.element}.pdf`;
}
