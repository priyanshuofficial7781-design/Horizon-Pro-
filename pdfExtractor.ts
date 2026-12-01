import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PdfExtractionResult {
  fileName: string;
  pageCount: number;
  extractedPages: number;
  text: string;
}

export async function extractTextFromPdfFile(
  file: File,
  onProgress?: (percent: number, page: number, total: number) => void
): Promise<PdfExtractionResult> {
  if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
    throw new Error('Please choose a valid .pdf document.');
  }

  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Please choose a PDF smaller than 15 MB to keep browser extraction fast.');
  }

  const arrayBuffer = await file.arrayBuffer();
  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });

  let pdfDoc: Awaited<typeof loadingTask.promise>;
  try {
    pdfDoc = await loadingTask.promise;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes('password')) {
      throw new Error('This PDF is password-protected. Please upload an unlocked PDF or paste the text.');
    }
    throw new Error('Unable to parse this PDF file in the browser. Try another PDF or paste text directly.');
  }

  const totalPages = pdfDoc.numPages;
  const maxPages = Math.min(totalPages, 35);
  const chunks: string[] = [];
  let totalChars = 0;
  const MAX_CHARS = 18000;

  for (let pageNum = 1; pageNum <= maxPages; pageNum++) {
    const page = await pdfDoc.getPage(pageNum);
    const textContent = await page.getTextContent();
    const pageText = textContent.items
      .map((item) => ('str' in item ? item.str : ''))
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (pageText) {
      chunks.push(`[Page ${pageNum}] ${pageText}`);
      totalChars += pageText.length;
    }

    if (onProgress) {
      onProgress(Math.round((pageNum / maxPages) * 100), pageNum, maxPages);
    }

    if (totalChars >= MAX_CHARS) {
      break;
    }
  }

  const fullText = chunks.join('\n\n').trim().slice(0, MAX_CHARS);
  if (fullText.length < 30) {
    throw new Error(
      'No selectable text was found in this PDF (it may be a scanned image PDF). Try pasting text or selecting a HORIZON note.'
    );
  }

  return {
    fileName: file.name,
    pageCount: totalPages,
    extractedPages: chunks.length,
    text: fullText,
  };
}
