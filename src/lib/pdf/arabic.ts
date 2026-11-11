/**
 * Arabic-first text layout for PDFKit.
 *
 * PDFKit/fontkit applies Arabic contextual shaping inside a single text run,
 * but it does not reorder a line for right-to-left reading. We therefore
 * measure and draw word by word, starting at the right margin. Latin and
 * numeric runs keep their internal left-to-right order.
 *
 * The Amiri font is embedded from src/assets/fonts, so generated PDFs do not
 * depend on a network connection or on a system font being installed.
 */

export type Direction = 'rtl' | 'ltr';

const ARABIC_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const LATIN_RE = /[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]/;
const DIGIT_RE = /[0-9\u0660-\u0669]/;

export function containsArabic(text: string): boolean {
  return ARABIC_RE.test(text);
}

function tokenDirection(token: string): Direction | 'neutral' {
  if (ARABIC_RE.test(token)) return 'rtl';
  if (LATIN_RE.test(token) || DIGIT_RE.test(token)) return 'ltr';
  return 'neutral';
}

function baseDirection(text: string): Direction {
  const tokens = text.split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const direction = tokenDirection(token);
    if (direction !== 'neutral') return direction;
  }
  return containsArabic(text) ? 'rtl' : 'ltr';
}

type Token = { text: string; width: number };

export type ParagraphOptions = {
  x: number;
  y: number;
  width: number;
  fontSize: number;
  font?: 'regular' | 'bold';
  color?: string;
  lineGap?: number;
  align?: 'right' | 'left' | 'center';
};

export type ParagraphLayout = {
  lines: Token[][];
  lineHeight: number;
  height: number;
  base: Direction;
  spaceWidth: number;
};

function currentFont(doc: PDFKit.PDFDocument, font: ParagraphOptions['font']): void {
  doc.font(font === 'bold' ? 'amiri-bold' : 'amiri');
}

function tokenWidth(doc: PDFKit.PDFDocument, text: string): number {
  return doc.widthOfString(text);
}

function splitLongToken(doc: PDFKit.PDFDocument, text: string, maxWidth: number): string[] {
  const width = tokenWidth(doc, text);
  if (width <= maxWidth) return [text];
  const parts: string[] = [];
  let rest = text;
  while (rest.length > 0) {
    let fit = 1;
    while (fit < rest.length && tokenWidth(doc, rest.slice(0, fit + 1)) <= maxWidth) fit++;
    parts.push(rest.slice(0, fit));
    rest = rest.slice(fit);
  }
  return parts;
}

export function layoutParagraph(
  doc: PDFKit.PDFDocument,
  text: string,
  options: ParagraphOptions,
): ParagraphLayout {
  currentFont(doc, options.font);
  doc.fontSize(options.fontSize);
  const spaceWidth = tokenWidth(doc, ' ') || options.fontSize * 0.22;
  const lineHeight = options.fontSize * 1.72 + (options.lineGap ?? 0);
  const lines: Token[][] = [];

  for (const rawLine of (text || '').split(/\r?\n/)) {
    const words = rawLine.trim().split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push([]);
      continue;
    }

    let current: Token[] = [];
    let currentWidth = 0;

    const pushCurrent = () => {
      if (current.length) {
        lines.push(current);
        current = [];
        currentWidth = 0;
      }
    };

    for (const word of words) {
      for (const part of splitLongToken(doc, word, options.width)) {
        const width = tokenWidth(doc, part);
        const needed = current.length ? spaceWidth + width : width;
        if (current.length && currentWidth + needed > options.width) {
          pushCurrent();
        }
        current.push({ text: part, width });
        currentWidth += current.length > 1 ? spaceWidth + width : width;
      }
    }
    pushCurrent();
  }

  if (lines.length === 0) lines.push([]);
  return {
    lines,
    lineHeight,
    height: lines.length * lineHeight,
    base: baseDirection(text),
    spaceWidth,
  };
}

function buildRuns(tokens: Token[]): Array<{ direction: Direction; tokens: Token[] }> {
  const directions = tokens.map((token) => tokenDirection(token.text));
  const resolved: Direction[] = directions.map((direction, index) => {
    if (direction !== 'neutral') return direction;
    for (let before = index - 1; before >= 0; before--) {
      if (directions[before] !== 'neutral') return directions[before] as Direction;
    }
    for (let after = index + 1; after < directions.length; after++) {
      if (directions[after] !== 'neutral') return directions[after] as Direction;
    }
    return 'rtl';
  });

  const runs: Array<{ direction: Direction; tokens: Token[] }> = [];
  tokens.forEach((token, index) => {
    const direction = resolved[index];
    const last = runs[runs.length - 1];
    if (last && last.direction === direction) last.tokens.push(token);
    else runs.push({ direction, tokens: [token] });
  });
  return runs;
}

function visualTokens(tokens: Token[], base: Direction): Token[] {
  if (base === 'ltr') {
    // In a left-to-right paragraph, reverse only RTL runs so that Arabic
    // phrases still read correctly inside a French line.
    return buildRuns(tokens).flatMap((run) =>
      run.direction === 'rtl' ? [...run.tokens].reverse() : run.tokens,
    );
  }
  return buildRuns(tokens).flatMap((run) =>
    run.direction === 'ltr' ? [...run.tokens].reverse() : run.tokens,
  );
}

function lineLeft(
  options: ParagraphOptions,
  lineWidth: number,
  base: Direction,
): number {
  const align = options.align ?? (base === 'rtl' ? 'right' : 'left');
  if (align === 'right') return options.x + options.width - lineWidth;
  if (align === 'center') return options.x + (options.width - lineWidth) / 2;
  return options.x;
}

export function drawParagraph(
  doc: PDFKit.PDFDocument,
  text: string,
  options: ParagraphOptions,
): number {
  const layout = layoutParagraph(doc, text, options);
  currentFont(doc, options.font);
  doc.fontSize(options.fontSize).fillColor(options.color ?? '#172033');

  layout.lines.forEach((line, index) => {
    const y = options.y + index * layout.lineHeight;
    if (!line.length) return;
    const tokens = visualTokens(line, layout.base);
    const lineWidth = tokens.reduce(
      (sum, token, tokenIndex) => sum + token.width + (tokenIndex ? layout.spaceWidth : 0),
      0,
    );
    if (layout.base === 'rtl') {
      let x = lineLeft(options, lineWidth, layout.base) + lineWidth;
      for (const token of tokens) {
        x -= token.width;
        doc.text(token.text, x, y, {
          lineBreak: false,
          width: Math.max(token.width + 2, 1),
          align: 'left',
        });
        x -= layout.spaceWidth;
      }
    } else {
      let x = lineLeft(options, lineWidth, layout.base);
      for (const token of tokens) {
        doc.text(token.text, x, y, {
          lineBreak: false,
          width: Math.max(token.width + 2, 1),
          align: 'left',
        });
        x += token.width + layout.spaceWidth;
      }
    }
  });

  return layout.height;
}

export function drawParagraphRight(
  doc: PDFKit.PDFDocument,
  text: string,
  options: Omit<ParagraphOptions, 'align'>,
): number {
  return drawParagraph(doc, text, { ...options, align: 'right' });
}


