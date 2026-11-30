import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';
import type { PlanDto, PhaseDto } from '@/lib/plans';
import { cleanText } from '@/lib/validation';
import {
  drawParagraph,
  layoutParagraph,
  type ParagraphLayout,
} from '@/lib/pdf/arabic';

const PAGE_WIDTH = 595.28;
const PAGE_HEIGHT = 841.89;
const MARGIN = 36;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
const CONTENT_BOTTOM = PAGE_HEIGHT - 58;

const COLORS = {
  primary: '#123B5D',
  primaryDark: '#0A2A44',
  secondary: '#0F766E',
  accent: '#F59E0B',
  ink: '#172033',
  muted: '#64748B',
  border: '#CBD5E1',
  soft: '#F1F5F9',
  softAlt: '#F8FAFC',
  white: '#FFFFFF',
  danger: '#B42318',
  dangerSoft: '#FEF3F2',
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: 'مسودة',
  VALIDATED: 'مصادق عليها',
  ARCHIVED: 'مؤرشفة',
};

const VERIFICATION_LABELS: Record<string, string> = {
  VERIFIED: 'مُتحقَّق منها',
  PARTIALLY_VERIFIED: 'مُتحقَّق منها جزئياً',
  SOURCE_METADATA_ONLY: 'بيانات مصدر فقط',
  LEGACY_UNVERIFIED: 'بيانات تراثية غير رسمية',
  UNVERIFIED: 'غير مُتحقَّق منها',
};

function fontPath(name: 'Amiri-Regular.ttf' | 'Amiri-Bold.ttf'): string {
  return path.join(process.cwd(), 'src', 'assets', 'fonts', name);
}

function safe(value: string | null | undefined, max = 1400): string {
  const text = cleanText(value);
  if (text.length <= max) return text;
  return `${text.slice(0, max).trimEnd()}…`;
}

function formatDate(value: string): string {
  try {
    return new Intl.DateTimeFormat('ar-MA', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(`${value}T00:00:00.000Z`));
  } catch {
    return value;
  }
}

function verificationLabel(status: string | null | undefined): string {
  return VERIFICATION_LABELS[status || 'UNVERIFIED'] || 'غير مُتحقَّق منها';
}

function sourceNote(plan: PlanDto): string {
  if (plan.contentOrigin === 'MANUAL') {
    return 'مذكرة يدوية من إعداد الأستاذ(ة): الحقول الفارغة لم تُملأ آلياً.';
  }
  const status = plan.lesson?.source?.verificationStatus || plan.lesson?.verificationStatus;
  const sourceTitle = plan.lesson?.source?.title;
  if (status && status !== 'VERIFIED') {
    return `تنبيه: هذه المذكرة مبنية على «${sourceTitle || 'مصدر غير رسمي'}» وحالته: ${verificationLabel(status)}. يجب التحقق من المحتوى قبل اعتماده رسمياً.`;
  }
  return sourceTitle
    ? `المصدر: ${sourceTitle} — ${verificationLabel(status)}.`
    : 'لم يُحدَّد مصدر رسمي لهذه المذكرة.';
}

function drawHeaderBand(
  doc: PDFKit.PDFDocument,
  plan: PlanDto,
  variant: 'formal' | 'compact',
): number {
  const height = variant === 'formal' ? 94 : 76;
  doc.rect(0, 0, PAGE_WIDTH, height).fill(COLORS.primary);
  doc.rect(0, height - 5, PAGE_WIDTH, 5).fill(COLORS.accent);

  doc.font('amiri-bold').fontSize(variant === 'formal' ? 19 : 16).fillColor(COLORS.white);
  drawParagraph(doc, 'المذكرة اليومية — التعليم الصريح', {
    x: MARGIN + 120,
    y: 20,
    width: CONTENT_WIDTH - 120,
    fontSize: variant === 'formal' ? 19 : 16,
    font: 'bold',
    color: COLORS.white,
    align: 'right',
  });

  doc.font('amiri').fontSize(9).fillColor('#DCE7F2');
  drawParagraph(
    doc,
    `${plan.level.name}  •  ${plan.subject.name}  •  ${plan.academicYear}`,
    {
      x: MARGIN + 120,
      y: variant === 'formal' ? 51 : 45,
      width: CONTENT_WIDTH - 120,
      fontSize: 9,
      color: '#DCE7F2',
      align: 'right',
    },
  );

  doc.font('amiri-bold').fontSize(10).fillColor(COLORS.accent);
  doc.text('Moudaris Pro', MARGIN + 8, 24, { lineBreak: false });
  doc.font('amiri').fontSize(7).fillColor('#DCE7F2');
  doc.text('مولّد المذكرات', MARGIN + 8, 40, { lineBreak: false });

  return height + 18;
}

type InfoCell = { label: string; value: string };

function drawInfoGrid(
  doc: PDFKit.PDFDocument,
  cells: InfoCell[],
  startY: number,
  columns: number,
): number {
  const gap = 0;
  const cellWidth = CONTENT_WIDTH / columns;
  let y = startY;
  for (let index = 0; index < cells.length; index += columns) {
    const row = cells.slice(index, index + columns);
    const layouts = row.map((cell) =>
      layoutParagraph(doc, cell.value || '—', {
        x: 0,
        y: 0,
        width: cellWidth - 16,
        fontSize: 9,
        font: 'bold',
      }),
    );
    const rowHeight = Math.max(38, ...layouts.map((layout) => layout.height + 20));
    let x = MARGIN + CONTENT_WIDTH;
    row.forEach((cell) => {
      x -= cellWidth;
      doc.rect(x, y, cellWidth - gap, rowHeight).fillAndStroke(COLORS.softAlt, COLORS.border);
      doc.font('amiri').fontSize(7).fillColor(COLORS.muted);
      drawParagraph(doc, cell.label, {
        x: x + 8,
        y: y + 5,
        width: cellWidth - 16,
        fontSize: 7,
        color: COLORS.muted,
        align: 'right',
      });
      drawParagraph(doc, cell.value || '—', {
        x: x + 8,
        y: y + 17,
        width: cellWidth - 16,
        fontSize: 9,
        font: 'bold',
        color: COLORS.ink,
        align: 'right',
      });
    });
    y += rowHeight;
  }
  return y;
}

function drawSectionTitle(
  doc: PDFKit.PDFDocument,
  title: string,
  y: number,
): number {
  doc.rect(MARGIN + CONTENT_WIDTH - 4, y + 2, 4, 15).fill(COLORS.accent);
  drawParagraph(doc, title, {
    x: MARGIN,
    y,
    width: CONTENT_WIDTH - 10,
    fontSize: 11,
    font: 'bold',
    color: COLORS.primary,
    align: 'right',
  });
  doc.moveTo(MARGIN, y + 20).lineTo(MARGIN + CONTENT_WIDTH, y + 20).strokeColor(COLORS.border).lineWidth(0.8).stroke();
  return y + 28;
}

function drawLabeledText(
  doc: PDFKit.PDFDocument,
  label: string,
  value: string,
  y: number,
  options?: { width?: number; fontSize?: number; muted?: boolean },
): number {
  const width = options?.width ?? CONTENT_WIDTH;
  doc.font('amiri-bold').fontSize(7.5).fillColor(COLORS.muted);
  drawParagraph(doc, label, {
    x: MARGIN,
    y,
    width,
    fontSize: 7.5,
    font: 'bold',
    color: COLORS.muted,
    align: 'right',
  });
  const height = drawParagraph(doc, value || 'غير محدد في المصدر', {
    x: MARGIN,
    y: y + 11,
    width,
    fontSize: options?.fontSize ?? 9,
    color: options?.muted ? COLORS.muted : COLORS.ink,
    align: 'right',
  });
  return y + 11 + height + 5;
}

type TableColumn = { key: string; label: string; width: number };

type TableOptions = {
  x: number;
  y: number;
  width: number;
  columns: TableColumn[];
  rows: Array<Record<string, string>>;
  fontSize?: number;
  headerFontSize?: number;
  onNewPage: () => number;
  minRowHeight?: number;
};

function cellLayout(
  doc: PDFKit.PDFDocument,
  text: string,
  width: number,
  fontSize: number,
): ParagraphLayout {
  return layoutParagraph(doc, text || '—', {
    x: 0,
    y: 0,
    width,
    fontSize,
  });
}

function drawTable(doc: PDFKit.PDFDocument, options: TableOptions): number {
  const fontSize = options.fontSize ?? 8.2;
  const headerFontSize = options.headerFontSize ?? 8.4;
  const padding = 4;
  let y = options.y;

  const drawHeader = () => {
    let x = options.x + options.width;
    const headerHeight = 24;
    for (const column of options.columns) {
      x -= column.width;
      doc.rect(x, y, column.width, headerHeight).fillAndStroke(COLORS.primary, COLORS.primary);
      doc.font('amiri-bold').fontSize(headerFontSize).fillColor(COLORS.white);
      drawParagraph(doc, column.label, {
        x: x + padding,
        y: y + 5,
        width: column.width - padding * 2,
        fontSize: headerFontSize,
        font: 'bold',
        color: COLORS.white,
        align: 'right',
      });
    }
    y += headerHeight;
  };

  drawHeader();

  options.rows.forEach((row, rowIndex) => {
    const layouts = options.columns.map((column) =>
      cellLayout(doc, row[column.key] || '—', column.width - padding * 2, fontSize),
    );
    const rowHeight = Math.max(
      options.minRowHeight ?? 30,
      ...layouts.map((layout) => layout.height + padding * 2 + 2),
    );

    if (y + rowHeight > CONTENT_BOTTOM) {
      doc.addPage();
      y = options.onNewPage();
      drawHeader();
    }

    let x = options.x + options.width;
    options.columns.forEach((column) => {
      x -= column.width;
      const fill = rowIndex % 2 === 0 ? COLORS.white : COLORS.softAlt;
      doc.rect(x, y, column.width, rowHeight).fillAndStroke(fill, COLORS.border);
      drawParagraph(doc, row[column.key] || '—', {
        x: x + padding,
        y: y + padding + 1,
        width: column.width - padding * 2,
        fontSize,
        color: COLORS.ink,
        align: 'right',
      });
    });
    y += rowHeight;
  });

  return y;
}

function phaseRows(plan: PlanDto): Array<Record<string, string>> {
  const phases = [...plan.phases].sort((a, b) => a.order - b.order);
  return phases.map((phase: PhaseDto) => ({
    phase: safe(phase.titleAr, 90),
    duration: `${phase.durationMinutes} د`,
    teacher: safe(phase.teacherActivity, 780),
    learner: safe(phase.learnerActivity, 780),
  }));
}

function runningHeader(doc: PDFKit.PDFDocument, plan: PlanDto, compact = false): number {
  doc.rect(0, 0, PAGE_WIDTH, compact ? 30 : 34).fill(COLORS.primary);
  doc.font('amiri-bold').fontSize(8.5).fillColor(COLORS.white);
  drawParagraph(doc, `المذكرة اليومية — ${plan.title}`, {
    x: MARGIN + 60,
    y: compact ? 9 : 10,
    width: CONTENT_WIDTH - 60,
    fontSize: 8.5,
    font: 'bold',
    color: COLORS.white,
    align: 'right',
  });
  doc.font('amiri').fontSize(7).fillColor('#DCE7F2');
  doc.text(`${plan.level.name} • ${plan.subject.name}`, MARGIN + 6, compact ? 10 : 12, {
    lineBreak: false,
  });
  return compact ? 46 : 52;
}

function drawFormalHeader(doc: PDFKit.PDFDocument, plan: PlanDto): number {
  let y = drawHeaderBand(doc, plan, 'formal');
  const cells: InfoCell[] = [
    { label: 'الجهة / المديرية', value: [plan.regionName, plan.directorateName].filter(Boolean).join(' — ') },
    { label: 'المؤسسة التعليمية', value: plan.schoolName || '—' },
    { label: 'الأستاذ(ة)', value: plan.teacherName || '—' },
    { label: 'المستوى الدراسي', value: plan.level.name },
    { label: 'المادة', value: plan.subject.name },
    { label: 'المسار', value: plan.pathway || '—' },
    { label: 'الأسبوع', value: plan.weekNumber ? String(plan.weekNumber) : '—' },
    { label: 'الحصة', value: plan.sessionNumber ? String(plan.sessionNumber) : '—' },
    { label: 'التاريخ', value: formatDate(plan.planDate) },
    { label: 'المدة', value: `${plan.durationMinutes} دقيقة` },
    { label: 'رقم الدرس', value: plan.lessonNumber ? String(plan.lessonNumber) : '—' },
    { label: 'حالة المذكرة', value: STATUS_LABELS[plan.status] || plan.status },
  ];
  y = drawInfoGrid(doc, cells, y, 3);
  return y + 14;
}

function drawFormalBody(doc: PDFKit.PDFDocument, plan: PlanDto, yStart: number): number {
  let y = drawSectionTitle(doc, 'بطاقة الدرس', yStart);

  doc.font('amiri-bold').fontSize(15).fillColor(COLORS.primaryDark);
  y += drawParagraph(doc, plan.title, {
    x: MARGIN,
    y,
    width: CONTENT_WIDTH,
    fontSize: 15,
    font: 'bold',
    color: COLORS.primaryDark,
    align: 'right',
  });
  y += 6;

  y = drawLabeledText(doc, 'الهدف التعلمي', plan.objective || 'غير محدد في المصدر', y);
  y = drawLabeledText(doc, 'الكفاية المستهدفة', plan.competency || 'غير محددة في المصدر', y);
  y = drawLabeledText(doc, 'المكتسبات السابقة', plan.prerequisites || 'غير محددة في المصدر', y);
  y = drawLabeledText(doc, 'الوسائل والمواد', plan.materials || 'غير محددة في المصدر', y);

  if (y > CONTENT_BOTTOM - 140) {
    doc.addPage();
    y = runningHeader(doc, plan);
  }

  y = drawSectionTitle(doc, 'مراحل التعليم الصريح', y + 2);
  y = drawTable(doc, {
    x: MARGIN,
    y,
    width: CONTENT_WIDTH,
    columns: [
      { key: 'phase', label: 'المرحلة', width: 82 },
      { key: 'duration', label: 'المدة', width: 38 },
      { key: 'teacher', label: 'نشاط الأستاذ(ة)', width: 201 },
      { key: 'learner', label: 'نشاط المتعلم(ة)', width: 202 },
    ],
    rows: phaseRows(plan),
    fontSize: 8.1,
    onNewPage: () => runningHeader(doc, plan),
  });

  if (y > CONTENT_BOTTOM - 120) {
    doc.addPage();
    y = runningHeader(doc, plan);
  }

  y = drawSectionTitle(doc, 'التقويم والمعالجة والملاحظات', y + 6);
  y = drawLabeledText(doc, 'التقويم', plan.assessment || 'لم يُحدد بعد — يُستكمل من طرف الأستاذ(ة).', y);
  y = drawLabeledText(doc, 'المعالجة والدعم', plan.remediation || 'لم تُحدد بعد — يُستكمل من طرف الأستاذ(ة).', y);
  y = drawLabeledText(doc, 'ملاحظات', plan.notes || 'لا توجد ملاحظات.', y);

  return y;
}

function drawCompactBody(doc: PDFKit.PDFDocument, plan: PlanDto, yStart: number): number {
  let y = yStart;
  y = drawSectionTitle(doc, 'بطاقة الدرس', y);
  doc.font('amiri-bold').fontSize(13).fillColor(COLORS.primaryDark);
  y += drawParagraph(doc, plan.title, {
    x: MARGIN,
    y,
    width: CONTENT_WIDTH,
    fontSize: 13,
    font: 'bold',
    color: COLORS.primaryDark,
    align: 'right',
  });
  y += 4;
  y = drawLabeledText(doc, 'الهدف التعلمي', plan.objective || 'غير محدد في المصدر', y, {
    fontSize: 8.5,
  });
  y = drawLabeledText(doc, 'الوسائل', plan.materials || 'غير محددة في المصدر', y, {
    fontSize: 8.5,
  });

  y = drawSectionTitle(doc, 'مراحل التعليم الصريح', y + 2);

  const cardWidth = (CONTENT_WIDTH - 12) / 2;
  const padding = 8;
  const phases = [...plan.phases].sort((a, b) => a.order - b.order);
  let index = 0;

  const cardHeight = (phase: PhaseDto): number => {
    const teacher = layoutParagraph(doc, safe(phase.teacherActivity, 520) || '—', {
      x: 0,
      y: 0,
      width: cardWidth - padding * 2,
      fontSize: 7.8,
    });
    const learner = layoutParagraph(doc, safe(phase.learnerActivity, 420) || '—', {
      x: 0,
      y: 0,
      width: cardWidth - padding * 2,
      fontSize: 7.8,
    });
    return Math.max(104, 52 + teacher.height + learner.height + 14);
  };

  while (index < phases.length) {
    const first = phases[index];
    const second = phases[index + 1];
    const heights = [cardHeight(first), second ? cardHeight(second) : 0];
    const rowHeight = Math.max(...heights);

    if (y + rowHeight > CONTENT_BOTTOM) {
      doc.addPage();
      y = runningHeader(doc, plan, true);
    }

    const drawCard = (phase: PhaseDto, x: number) => {
      const height = cardHeight(phase);
      doc.roundedRect(x, y, cardWidth, height, 5).fillAndStroke(COLORS.white, COLORS.border);
      doc.rect(x + cardWidth - 4, y, 4, height).fill(COLORS.secondary);
      doc.font('amiri-bold').fontSize(9).fillColor(COLORS.primary);
      drawParagraph(doc, safe(phase.titleAr, 100), {
        x: x + padding + 34,
        y: y + 7,
        width: cardWidth - padding * 2 - 34,
        fontSize: 9,
        font: 'bold',
        color: COLORS.primary,
        align: 'right',
      });
      doc.font('amiri').fontSize(7).fillColor(COLORS.muted);
      doc.text(`${phase.durationMinutes} د`, x + padding, y + 9, { lineBreak: false });

      let innerY = y + 24;
      doc.font('amiri-bold').fontSize(6.8).fillColor(COLORS.muted);
      drawParagraph(doc, 'الأستاذ(ة)', {
        x: x + padding,
        y: innerY,
        width: cardWidth - padding * 2,
        fontSize: 6.8,
        font: 'bold',
        color: COLORS.muted,
        align: 'right',
      });
      innerY += 9;
      innerY += drawParagraph(doc, safe(phase.teacherActivity, 520) || '—', {
        x: x + padding,
        y: innerY,
        width: cardWidth - padding * 2,
        fontSize: 7.8,
        color: COLORS.ink,
        align: 'right',
      });
      innerY += 4;
      doc.font('amiri-bold').fontSize(6.8).fillColor(COLORS.muted);
      drawParagraph(doc, 'المتعلم(ة)', {
        x: x + padding,
        y: innerY,
        width: cardWidth - padding * 2,
        fontSize: 6.8,
        font: 'bold',
        color: COLORS.muted,
        align: 'right',
      });
      innerY += 9;
      drawParagraph(doc, safe(phase.learnerActivity, 420) || '—', {
        x: x + padding,
        y: innerY,
        width: cardWidth - padding * 2,
        fontSize: 7.8,
        color: COLORS.ink,
        align: 'right',
      });
    };

    drawCard(first, MARGIN + cardWidth + 12);
    if (second) drawCard(second, MARGIN);

    index += 2;
    y += rowHeight + 12;
  }

  if (y > CONTENT_BOTTOM - 120) {
    doc.addPage();
    y = runningHeader(doc, plan, true);
  }

  y = drawSectionTitle(doc, 'التقويم والمعالجة', y + 4);
  y = drawLabeledText(doc, 'التقويم', plan.assessment || 'لم يُحدد بعد.', y, { fontSize: 8.5 });
  y = drawLabeledText(doc, 'المعالجة', plan.remediation || 'لم تُحدد بعد.', y, { fontSize: 8.5 });
  y = drawLabeledText(doc, 'ملاحظات', plan.notes || 'لا توجد ملاحظات.', y, { fontSize: 8.5 });

  return y;
}

function drawFooters(doc: PDFKit.PDFDocument, plan: PlanDto): void {
  const range = doc.bufferedPageRange();
  for (let index = 0; index < range.count; index++) {
    doc.switchToPage(range.start + index);
    // The footer sits below the normal content bottom. Without relaxing the
    // bottom margin PDFKit treats it as overflow and silently appends a blank
    // page for every footer line.
    doc.page.margins.bottom = 12;
    const y = PAGE_HEIGHT - 42;
    doc.moveTo(MARGIN, y).lineTo(PAGE_WIDTH - MARGIN, y).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    doc.font('amiri').fontSize(6.8).fillColor(COLORS.muted);
    doc.text('Moudaris Pro — مذكرة مولّدة من قاعدة بيانات الدرس', MARGIN, y + 7, {
      lineBreak: false,
    });
    const pageLabel = `صفحة ${index + 1} من ${range.count}`;
    doc.text(pageLabel, PAGE_WIDTH - MARGIN - 90, y + 7, { lineBreak: false, width: 90, align: 'right' });
    if (plan.contentOrigin !== 'MANUAL' && plan.lesson?.verificationStatus !== 'VERIFIED') {
      doc.font('amiri').fontSize(6.4).fillColor(COLORS.danger);
      doc.text(verificationLabel(plan.lesson?.verificationStatus), MARGIN + 220, y + 7, {
        lineBreak: false,
        width: 140,
        align: 'right',
      });
    }
  }
}

function drawSourceBox(doc: PDFKit.PDFDocument, plan: PlanDto, y: number): number {
  const note = sourceNote(plan);
  const layout = layoutParagraph(doc, note, {
    x: 0,
    y: 0,
    width: CONTENT_WIDTH - 24,
    fontSize: 7.6,
  });
  const height = layout.height + 18;
  if (y + height > CONTENT_BOTTOM) {
    doc.addPage();
    y = runningHeader(doc, plan);
  }
  const isWarning = plan.contentOrigin !== 'MANUAL' && plan.lesson?.verificationStatus !== 'VERIFIED';
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, height, 4).fillAndStroke(
    isWarning ? COLORS.dangerSoft : COLORS.soft,
    isWarning ? '#FECACA' : COLORS.border,
  );
  doc.rect(MARGIN + CONTENT_WIDTH - 4, y, 4, height).fill(isWarning ? COLORS.danger : COLORS.secondary);
  drawParagraph(doc, note, {
    x: MARGIN + 10,
    y: y + 8,
    width: CONTENT_WIDTH - 24,
    fontSize: 7.6,
    color: isWarning ? COLORS.danger : COLORS.muted,
    align: 'right',
  });
  return y + height;
}

function drawNotesBlock(doc: PDFKit.PDFDocument, plan: PlanDto, y: number): number {
  const height = 96;
  if (y + 28 + height > CONTENT_BOTTOM) {
    doc.addPage();
    y = runningHeader(doc, plan);
  }
  y = drawSectionTitle(doc, 'ملاحظات المفتش(ة) وتتبع التنفيذ', y + 6);
  doc.roundedRect(MARGIN, y, CONTENT_WIDTH, height, 4).fillAndStroke(COLORS.softAlt, COLORS.border);
  drawParagraph(doc, 'تُستكمل هذه الخانة يدوياً بعد الحصة أو الزيارة التربوية.', {
    x: MARGIN + 10,
    y: y + 8,
    width: CONTENT_WIDTH - 20,
    fontSize: 7,
    color: COLORS.muted,
    align: 'right',
  });
  for (let line = 0; line < 3; line++) {
    const lineY = y + 30 + line * 20;
    doc
      .moveTo(MARGIN + 12, lineY)
      .lineTo(MARGIN + CONTENT_WIDTH - 12, lineY)
      .dash(2, { space: 3 })
      .strokeColor(COLORS.border)
      .lineWidth(0.6)
      .stroke()
      .undash();
  }
  return y + height;
}

function drawSignatureBlock(doc: PDFKit.PDFDocument, plan: PlanDto, y: number): number {
  const boxHeight = 54;
  const gap = 8;
  const boxWidth = (CONTENT_WIDTH - gap * 2) / 3;
  if (y + 28 + boxHeight > CONTENT_BOTTOM) {
    doc.addPage();
    y = runningHeader(doc, plan);
  }
  y = drawSectionTitle(doc, 'التوقيعات والاعتماد', y + 6);
  const boxes = [
    { label: 'الأستاذ(ة)', name: plan.teacherName || '' },
    { label: 'مدير(ة) المؤسسة', name: '' },
    { label: 'المفتش(ة) التربوي', name: '' },
  ];
  let x = MARGIN + CONTENT_WIDTH;
  for (const box of boxes) {
    x -= boxWidth;
    doc.roundedRect(x, y, boxWidth, boxHeight, 4).fillAndStroke(COLORS.softAlt, COLORS.border);
    drawParagraph(doc, box.label, {
      x: x + 8,
      y: y + 7,
      width: boxWidth - 16,
      fontSize: 7.5,
      font: 'bold',
      color: COLORS.muted,
      align: 'right',
    });
    if (box.name) {
      drawParagraph(doc, box.name, {
        x: x + 8,
        y: y + 20,
        width: boxWidth - 16,
        fontSize: 8.5,
        font: 'bold',
        color: COLORS.ink,
        align: 'right',
      });
    }
    doc.moveTo(x + 8, y + boxHeight - 18).lineTo(x + boxWidth - 8, y + boxHeight - 18).strokeColor(COLORS.border).lineWidth(0.6).stroke();
    drawParagraph(doc, 'التاريخ: ....../....../........', {
      x: x + 8,
      y: y + boxHeight - 13,
      width: boxWidth - 16,
      fontSize: 6.2,
      color: COLORS.muted,
      align: 'right',
    });
    x -= gap;
  }
  return y + boxHeight;
}

export type PdfTemplate = 'formal' | 'compact';

export async function renderPlanPdf(plan: PlanDto, template: PdfTemplate = 'formal'): Promise<Buffer> {
  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: MARGIN, bottom: 58, left: MARGIN, right: MARGIN },
      bufferPages: true,
      info: {
        Title: `المذكرة اليومية — ${plan.title}`,
        Author: plan.teacherName || 'Moudaris Pro',
        Subject: `${plan.level.name} — ${plan.subject.name} — ${plan.planDate}`,
        Keywords: 'المذكرة اليومية, التعليم الصريح, Moudaris Pro',
        Creator: 'Moudaris Pro',
        Producer: 'Moudaris Pro / PDFKit',
      },
    });

    const chunks: Buffer[] = [];
    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    doc.registerFont('amiri', fontPath('Amiri-Regular.ttf'));
    doc.registerFont('amiri-bold', fontPath('Amiri-Bold.ttf'));
    doc.font('amiri');

    let y: number;
    if (template === 'compact') {
      y = drawHeaderBand(doc, plan, 'compact');
      const cells: InfoCell[] = [
        { label: 'الأستاذ(ة)', value: plan.teacherName || '—' },
        { label: 'المؤسسة', value: plan.schoolName || '—' },
        { label: 'المستوى / المادة', value: `${plan.level.name} — ${plan.subject.name}` },
        { label: 'التاريخ / المدة', value: `${formatDate(plan.planDate)} — ${plan.durationMinutes} د` },
        { label: 'الأسبوع / الحصة', value: `${plan.weekNumber ?? '—'} / ${plan.sessionNumber ?? '—'}` },
        { label: 'المسار', value: plan.pathway || '—' },
      ];
      y = drawInfoGrid(doc, cells, y, 2);
      y += 10;
      y = drawCompactBody(doc, plan, y);
      y += 10;
      y = drawSourceBox(doc, plan, y);
      y = drawNotesBlock(doc, plan, y + 8);
      drawSignatureBlock(doc, plan, y + 8);
    } else {
      y = drawFormalHeader(doc, plan);
      y = drawFormalBody(doc, plan, y);
      y += 8;
      y = drawSourceBox(doc, plan, y);
      y = drawNotesBlock(doc, plan, y + 8);
      drawSignatureBlock(doc, plan, y + 8);
    }

    drawFooters(doc, plan);
    doc.end();
  });
}

export function pdfFileName(plan: PlanDto, template: PdfTemplate): string {
  return `moudaris-plan-${plan.planDate}-${plan.id.slice(0, 8)}-${template}.pdf`;
}

export function pdfVerificationSummary(plan: PlanDto): string {
  return sourceNote(plan);
}

export function ensureFontFiles(): void {
  for (const file of ['Amiri-Regular.ttf', 'Amiri-Bold.ttf'] as const) {
    if (!fs.existsSync(fontPath(file))) {
      throw new Error(`PDF font is missing: ${fontPath(file)}`);
    }
  }
}
