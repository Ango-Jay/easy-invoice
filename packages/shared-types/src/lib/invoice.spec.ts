import { INVOICE_STATUSES } from './invoice.js';
import { PAYMENT_REQUEST_STATUSES } from './payment-request.js';

describe('status lists', () => {
  it('mirror the on-chain enum order', () => {
    expect(INVOICE_STATUSES).toEqual(['Issued', 'PartiallyPaid', 'Overdue', 'Paid', 'Cancelled']);
  });

  it('start payment requests as pending', () => {
    expect(PAYMENT_REQUEST_STATUSES[0]).toBe('pending');
  });
});
