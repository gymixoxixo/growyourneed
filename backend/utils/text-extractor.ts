import fs from 'fs';
import path from 'path';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';

export interface ExtractionResult {
  text: string;
  pageCount?: number;
  wordCount: number;
}

const EXTRACTORS: Record<string, (filePath: string) => Promise<ExtractionResult>> = {
  '.pdf': extractPdf,
  '.docx': extractDocx,
  '.doc': extractDocx,
  '.txt': extractPlainText,
  '.csv': extractPlainText,
  '.md': extractPlainText,
};

export function canExtract(filename: string): boolean {
  const ext = path.extname(filename).toLowerCase();
  return ext in EXTRACTORS;
}

export async function extractText(filePath: string): Promise<ExtractionResult> {
  const ext = path.extname(filePath).toLowerCase();
  const extractor = EXTRACTORS[ext];
  if (!extractor) {
    throw new Error(`Unsupported file type: ${ext}`);
  }
  return extractor(filePath);
}

async function extractPdf(filePath: string): Promise<ExtractionResult> {
  const buffer = fs.readFileSync(filePath);
  const pdf = new PDFParse({ data: new Uint8Array(buffer) });
  const result = await pdf.getText();
  const text = result.text.trim();
  await pdf.destroy();
  return {
    text,
    pageCount: result.total,
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
}

async function extractDocx(filePath: string): Promise<ExtractionResult> {
  const result = await mammoth.extractRawText({ path: filePath });
  const text = result.value.trim();
  return {
    text,
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
}

async function extractPlainText(filePath: string): Promise<ExtractionResult> {
  const text = fs.readFileSync(filePath, 'utf-8').trim();
  return {
    text,
    wordCount: text.split(/\s+/).filter(Boolean).length,
  };
}
