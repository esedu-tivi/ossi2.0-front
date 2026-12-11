// The etenemissuunnitelma and the opiskelutodistus as PDF files, made in the browser with pdfmake.
// pdfmake and its fonts are loaded only when a PDF is made.

import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import { ORGANIZATION, ORGANIZATION_LOGO_URL } from '@/config/organization';
import {
  computeSchedule, daysBetween, fiDate, fiLongDate, fiShortDate, today, type ScheduleBreak, type ScheduleDraft,
} from './study-schedule';

async function pdfMake() {
  const [{ default: pdf }, { default: vfs }] = await Promise.all([
    import('pdfmake/build/pdfmake'),
    import('pdfmake/build/vfs_fonts'),
  ]);
  pdf.addVirtualFileSystem(vfs);
  return pdf;
}

/** A file name without characters that file systems refuse. */
export const fileName = (...parts: string[]) =>
  `${parts.filter(Boolean).join('-').replace(/[\\/:*?"<>|]+/g, '').replace(/\s+/g, '-')}.pdf`;

async function download(doc: TDocumentDefinitions, name: string) {
  const pdf = await pdfMake();
  await pdf.createPdf({ ...doc, defaultStyle: { font: 'Roboto', fontSize: 10, ...doc.defaultStyle } }).download(name);
}

async function logoDataUrl(): Promise<string | null> {
  if (!ORGANIZATION_LOGO_URL) return null;
  try {
    const blob = await (await fetch(ORGANIZATION_LOGO_URL)).blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

export interface ScheduleStudent {
  firstName: string;
  lastName: string;
  groupId?: string | null;
  qualificationName?: string | null;
  titleName?: string | null;
}

/** The plan's document: the rows and holidays as the teacher's table, the dates computed. */
export function scheduleDocument(draft: ScheduleDraft, holidays: ScheduleBreak[], student: ScheduleStudent, updated?: string | null): TDocumentDefinitions {
  const computed = computeSchedule(draft, holidays);
  const header: TableCell[] = ['Teema', 'Projekti', 'Kesto (pv)', 'Deadline', 'Huomio'].map(text => ({ text, bold: true, fillColor: '#eeeeee' }));
  const body: TableCell[][] = [header];
  for (const item of computed.items) {
    if (item.type === 'break') {
      const { label, start, end } = item.item;
      body.push(['', { text: `${label} ${fiShortDate(start)}–${fiDate(end)}`, bold: true }, { text: String(daysBetween(start, end) + 1), alignment: 'right', color: '#666666' }, { text: fiDate(end), alignment: 'right' }, '']);
    } else {
      const { row, end } = item.scheduled;
      const bold = row.kind === 'DEMO';
      body.push([
        { text: row.theme, bold },
        { text: row.label, bold },
        { text: row.days > 0 ? String(row.days) : '–', alignment: 'right', bold },
        { text: end ? fiDate(end) : '', alignment: 'right', bold },
        row.note,
      ]);
    }
  }

  const info = [
    `Opiskelija: ${student.firstName} ${student.lastName}${student.groupId ? ` (${student.groupId})` : ''}`,
    student.qualificationName ? `Tutkinto: ${student.qualificationName}${student.titleName ? `, ${student.titleName}` : ''}` : '',
    `Aloitus ${fiDate(computed.rows.find(r => r.start)?.start ?? draft.startDate)}${computed.end ? ` · arvioitu valmistuminen ${fiDate(computed.end)}` : ''} · yhteensä ${computed.totalDays} koulupäivää`,
  ].filter(Boolean);

  const content: Content[] = [
    { text: draft.title, style: 'title' },
    { text: info.join('\n'), margin: [0, 0, 0, 12] },
    {
      table: { headerRows: 1, widths: [45, '*', 55, 60, '*'], body },
      layout: { hLineColor: () => '#999999', vLineColor: () => '#999999', paddingTop: () => 3, paddingBottom: () => 3 },
    },
    { text: 'Kesto koulupäivinä (ma–pe). Arkipyhät ja lomat eivät ole koulupäiviä.', fontSize: 8, color: '#666666', margin: [0, 4, 0, 0] },
  ];
  if (draft.notes.trim()) content.push({ text: 'Lisätiedot', bold: true, margin: [0, 14, 0, 4] }, { text: draft.notes.trim() });

  return {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [36, 36, 36, 40],
    info: { title: `${draft.title} – ${student.firstName} ${student.lastName}` },
    content,
    styles: { title: { fontSize: 16, bold: true, margin: [0, 0, 0, 8] } },
    footer: (page, pages) => ({
      columns: [
        { text: `Tulostettu ${fiDate(today())}${updated ? ` · suunnitelma päivitetty ${fiDate(updated)}` : ''}`, fontSize: 8, color: '#666666' },
        { text: `${page}/${pages}`, alignment: 'right', fontSize: 8, color: '#666666' },
      ],
      margin: [36, 12, 36, 0],
    }),
  };
}

export async function downloadSchedulePdf(draft: ScheduleDraft, holidays: ScheduleBreak[], student: ScheduleStudent, updated?: string | null) {
  await download(scheduleDocument(draft, holidays, student, updated), fileName('Etenemissuunnitelma', student.lastName, student.firstName, today()));
}

export interface CertificateUnit {
  key: string;
  name: string;
  scope: string;
  status: string;
}

/** What the opiskelutodistus says; the teacher checks and completes it before the PDF. */
export interface CertificateData {
  date: string;
  studentName: string;
  intro: string;
  progress: string;
  vocationalHeading: string;
  units: CertificateUnit[];
  commonHeading: string;
  /** One item a line. */
  common: string;
  commonNote: string;
  closing: string;
  place: string;
  signerName: string;
  signerTitle: string;
  signerPhone: string;
}

const paragraphs = (text: string, margin: [number, number, number, number] = [0, 0, 0, 12]): Content[] =>
  text.split(/\n\s*\n/).map(p => p.trim()).filter(Boolean).map(p => ({ text: p, margin }));

export function certificateDocument(data: CertificateData, logo: string | null): TDocumentDefinitions {
  const units = data.units.filter(u => u.name.trim());
  const commonLines = data.common.split('\n').map(l => l.trim()).filter(Boolean);
  const content: Content[] = [
    { text: 'Opiskelutodistus', fontSize: 24, bold: true, margin: [0, 60, 0, 22] },
    ...paragraphs(data.intro),
    ...paragraphs(data.progress),
  ];
  if (units.length > 0 || commonLines.length > 0) content.push({ text: 'Opiskelusuunnitelma:', bold: true, margin: [0, 4, 0, 10] });
  if (units.length > 0) {
    content.push(
      { text: data.vocationalHeading, bold: true, margin: [0, 0, 0, 8] },
      {
        table: {
          widths: [12, 'auto', '*'],
          body: units.map(u => ['-', `${u.name.trim()}${u.scope.trim() ? ` ${u.scope.trim()} osp` : ''}`, { text: u.status, margin: [12, 0, 0, 0] }]),
        },
        layout: 'noBorders',
        margin: [16, 0, 0, 12],
      },
    );
  }
  if (commonLines.length > 0) {
    content.push(
      { text: data.commonHeading, bold: true, margin: [0, 4, 0, 8] },
      { table: { widths: [12, '*'], body: commonLines.map(line => ['-', line]) }, layout: 'noBorders', margin: [16, 0, 0, data.commonNote.trim() ? 2 : 12] },
    );
    if (data.commonNote.trim()) content.push({ text: data.commonNote.trim(), margin: [32, 0, 0, 12] });
  }
  content.push(
    ...paragraphs(data.closing, [0, 12, 0, 24]),
    { text: `${data.place.trim()} ${fiDate(data.date)}`.trim(), margin: [0, 0, 0, 24] },
    { text: [data.signerName, data.signerTitle, data.signerPhone ? `p. ${data.signerPhone}` : ''].filter(s => s.trim()).join('\n'), lineHeight: 1.3 },
  );

  return {
    pageSize: 'A4',
    pageMargins: [62, 70, 56, 90],
    info: { title: `Opiskelutodistus – ${data.studentName}` },
    defaultStyle: { fontSize: 11, lineHeight: 1.25 },
    header: {
      columns: [
        logo ? { image: logo, fit: [150, 50] } : { text: ORGANIZATION.name, bold: true, fontSize: 13 },
        { text: fiLongDate(data.date), alignment: 'left', margin: [120, 6, 0, 0] },
      ],
      margin: [62, 30, 56, 0],
    },
    footer: {
      columns: [
        {
          stack: [
            { text: [{ text: ORGANIZATION.name, bold: true }, ` ${ORGANIZATION.englishName}`] },
            {
              columns: ORGANIZATION.campuses.map(c => ({ text: [{ text: `${c.name}\n`, bold: true }, `${c.street}\n${c.city}`], width: 'auto', margin: [0, 4, 24, 0] })),
            },
          ],
        },
        { text: ORGANIZATION.website, bold: true, alignment: 'right', width: 'auto' },
      ],
      fontSize: 8,
      lineHeight: 1.1,
      margin: [62, 10, 56, 0],
    },
    content,
  };
}

export async function downloadCertificatePdf(data: CertificateData) {
  const doc = certificateDocument(data, await logoDataUrl());
  const [first, ...rest] = data.studentName.trim().split(/\s+/);
  await download(doc, fileName('Opiskelutodistus', rest.join(' '), first, data.date));
}
