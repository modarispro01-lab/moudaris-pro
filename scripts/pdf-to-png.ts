/**
 * Renders every page of a PDF to PNG for visual QA.
 *
 * Usage:
 *   node --import tsx scripts/pdf-to-png.ts <input.pdf> <output-prefix> [scale]
 */
import fs from 'node:fs/promises';
import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

async function main() {
  const input = process.argv[2];
  const prefix = process.argv[3] || 'page';
  const scale = Number(process.argv[4] || 1.5);
  if (!input) throw new Error('Usage: pdf-to-png.ts <input.pdf> <output-prefix> [scale]');

  const data = new Uint8Array(await fs.readFile(input));
  const loadingTask = getDocument({ data, useSystemFonts: true });
  const document = await loadingTask.promise;
  console.log(`pages: ${document.numPages}`);

  for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
    const page = await document.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    const canvas = createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
    const context = canvas.getContext('2d');
    await page.render({ canvasContext: context as never, canvas: canvas as never, viewport }).promise;
    const output = `${prefix}-${pageNumber}.png`;
    await fs.writeFile(output, canvas.toBuffer('image/png'));
    console.log(`${output} (${Math.ceil(viewport.width)}×${Math.ceil(viewport.height)})`);
  }
  await loadingTask.destroy();
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
