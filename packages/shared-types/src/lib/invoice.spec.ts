import { INVOICE_STATUSES } from './invoice.js';

describe('INVOICE_STATUSES', () => {
  it('starts with draft', () => {
    expect(INVOICE_STATUSES[0]).toBe('draft');
  });
});
