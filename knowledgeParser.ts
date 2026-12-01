import { KnowledgeDoc, Note } from '../types/horizon';
import { generateDocId } from './validators';
import { extractTextFromPdfFile } from './pdfExtractor';

export interface KnowledgeSnippet {
  source: string;
  excerpt: string;
  score: number;
}

const MAX_FILE_BYTES = 512 * 1024; // 512 KB text limit
const CHUNK_SIZE = 750;
const CHUNK_OVERLAP = 120;

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function splitCsvLines(raw: string): string {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return '';
  const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim());
  const rows = lines.slice(1, 200).map((line, idx) => {
    const cols = line.split(',').map((c) => c.replace(/^"|"$/g, '').trim());
    const pairs = headers.map((h, i) => `${h || `Col${i + 1}`}: ${cols[i] ?? ''}`);
    return `Row ${idx + 1}: ${pairs.join(' | ')}`;
  });
  return [`Columns: ${headers.join(', ')}`, ...rows].join('\n');
}

export function chunkText(text: string): string[] {
  const clean = text.replace(/\r\n/g, '\n').trim();
  if (!clean) return [];
  const chunks: string[] = [];
  let start = 0;
  while (start < clean.length && chunks.length < 40) {
    const end = Math.min(clean.length, start + CHUNK_SIZE);
    chunks.push(clean.slice(start, end).trim());
    if (end >= clean.length) break;
    start = Math.max(start + 1, end - CHUNK_OVERLAP);
  }
  return chunks;
}

export async function parseStudyFile(file: File): Promise<{ doc?: KnowledgeDoc; error?: string }> {
  const name = file.name || 'study-file';
  const ext = name.split('.').pop()?.toLowerCase() || '';

  if (ext === 'pdf' || file.type === 'application/pdf') {
    try {
      const pdfRes = await extractTextFromPdfFile(file);
      const chunks = chunkText(pdfRes.text);
      return {
        doc: {
          id: generateDocId('kdoc'),
          name: name.slice(0, 80),
          fileType: 'pdf',
          sizeLabel: `${formatSize(file.size)} · ${pdfRes.extractedPages}p`,
          content: pdfRes.text.slice(0, 24000),
          chunks,
        },
      };
    } catch (err) {
      return { error: err instanceof Error ? err.message : 'Unable to extract text from PDF.' };
    }
  }

  if (ext !== 'txt' && ext !== 'md' && ext !== 'csv') {
    return { error: 'Unsupported format. Upload .pdf, .txt, .md, or .csv study files.' };
  }
  if (file.size > MAX_FILE_BYTES) {
    return { error: 'Text file exceeds 512 KB client limit. Split larger files first.' };
  }

  const rawText = await file.text();
  const normalized = ext === 'csv' ? splitCsvLines(rawText) : rawText.trim();
  if (!normalized) {
    return { error: 'The uploaded file appears to be empty.' };
  }

  const chunks = chunkText(normalized);
  return {
    doc: {
      id: generateDocId('kdoc'),
      name: name.slice(0, 80),
      fileType: ext,
      sizeLabel: formatSize(file.size),
      content: normalized.slice(0, 24000),
      chunks,
    },
  };
}

function tokenizeQuery(query: string): string[] {
  const stop = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'what', 'how', 'why', 'into', 'about', 'can', 'you', 'explain', 'summarize']);
  return query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !stop.has(w));
}

export function searchKnowledgeSources(
  query: string,
  docs: KnowledgeDoc[],
  notes: Note[],
  includeNotes: boolean,
  maxSnippets = 5
): KnowledgeSnippet[] {
  const terms = tokenizeQuery(query);
  const candidates: KnowledgeSnippet[] = [];

  docs.forEach((d) => {
    const chunks = d.chunks.length > 0 ? d.chunks : [d.content.slice(0, CHUNK_SIZE)];
    chunks.forEach((chunk, idx) => {
      const lower = chunk.toLowerCase();
      let score = 0;
      terms.forEach((t) => {
        if (lower.includes(t)) score += 2;
      });
      if (terms.length === 0 && idx === 0) score = 1;
      if (score > 0 || idx === 0) {
        candidates.push({
          source: d.name,
          excerpt: chunk,
          score: score || 0.5,
        });
      }
    });
  });

  if (includeNotes) {
    notes.forEach((n) => {
      const combined = `${n.title}\n${n.category}\n${n.content}`;
      const lower = combined.toLowerCase();
      let score = 0;
      terms.forEach((t) => {
        if (lower.includes(t)) score += n.title.toLowerCase().includes(t) ? 3 : 2;
      });
      if (score > 0 || (terms.length === 0 && n.pinned)) {
        candidates.push({
          source: `Note: ${n.title}`,
          excerpt: combined.slice(0, CHUNK_SIZE),
          score: score || 0.5,
        });
      }
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  return candidates.slice(0, maxSnippets);
}
