import { canonicalJson, documentMatchesHash, hashInvoiceDocument, type InvoiceDocument } from './document.js';

const doc: InvoiceDocument = {
  version: 1,
  invoiceNumber: 'INV-001',
  issuerName: 'EasyFast Studio',
  customerName: 'Acme Ltd',
  currency: 'tUSD8',
  items: [{ description: 'Design', quantity: '10', unitPrice: '50' }],
  issuedAt: '2026-12-10T00:00:00.000Z',
};

describe('canonicalJson', () => {
  it('sorts keys recursively and drops undefined values', () => {
    expect(canonicalJson({ b: 1, a: { d: undefined, c: [2, { z: 1, y: 2 }] } })).toBe(
      '{"a":{"c":[2,{"y":2,"z":1}]},"b":1}',
    );
  });

  it('rejects values that do not survive JSON', () => {
    expect(() => canonicalJson({ a: 1n })).toThrow(TypeError);
    expect(() => canonicalJson({ a: new Date() })).toThrow(TypeError);
    expect(() => canonicalJson({ a: Number.NaN })).toThrow(TypeError);
  });
});

describe('hashInvoiceDocument', () => {
  it('is independent of key order and optional undefined fields', () => {
    const reordered = JSON.parse(JSON.stringify({ ...doc, notes: undefined })) as InvoiceDocument;
    const shuffled = Object.fromEntries(Object.entries(reordered).reverse()) as unknown as InvoiceDocument;
    expect(hashInvoiceDocument(shuffled)).toBe(hashInvoiceDocument(doc));
  });

  it('detects any edit to the document', () => {
    const hash = hashInvoiceDocument(doc);
    expect(documentMatchesHash(doc, hash.toUpperCase().replace('0X', '0x'))).toBe(true);
    const tampered = { ...doc, items: [{ ...doc.items[0], unitPrice: '5' }] };
    expect(documentMatchesHash(tampered, hash)).toBe(false);
  });
});
