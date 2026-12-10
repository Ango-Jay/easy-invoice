import { keccak256, stringToBytes, type Hex } from 'viem';
import type { LineItem } from './line-items.js';

export const INVOICE_DOCUMENT_VERSION = 1;

/** The off-chain invoice document. Its canonical hash is anchored on-chain. */
export interface InvoiceDocument {
  version: typeof INVOICE_DOCUMENT_VERSION;
  invoiceNumber: string;
  issuerName: string;
  customerName: string;
  customerEmail?: string;
  notes?: string;
  currency: string;
  items: LineItem[];
  /** ISO-8601 timestamp. */
  issuedAt: string;
}

type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

function normalize(value: unknown, path: string): Json | undefined {
  if (value === undefined) return undefined;
  if (value === null || typeof value === 'string' || typeof value === 'boolean') {
    return value;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) throw new TypeError(`${path} is not a finite number`);
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item, i) => normalize(item, `${path}[${i}]`) ?? null);
  }
  if (typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: { [key: string]: Json } = {};
    for (const key of Object.keys(value).sort()) {
      const normalized = normalize((value as Record<string, unknown>)[key], `${path}.${key}`);
      if (normalized !== undefined) out[key] = normalized;
    }
    return out;
  }
  throw new TypeError(`${path} cannot be canonicalised (${typeof value})`);
}

/**
 * Deterministic JSON: object keys sorted, undefined fields dropped, no whitespace.
 * Anyone holding the document can reproduce the hash regardless of key order.
 */
export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalize(value, '$') ?? null);
}

export function hashInvoiceDocument(doc: InvoiceDocument): Hex {
  return keccak256(stringToBytes(canonicalJson(doc)));
}

/** Case-insensitive comparison of a document against the hash stored on-chain. */
export function documentMatchesHash(doc: InvoiceDocument, onChainHash: string): boolean {
  return hashInvoiceDocument(doc).toLowerCase() === onChainHash.toLowerCase();
}
