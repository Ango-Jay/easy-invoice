import { invoiceManagerAbi } from '@easyfast-invoice/invoice-core';

const { normalizedAbi } = require('./gen-abi.cjs');

describe('InvoiceManager ABI', () => {
  it('matches the ABI compiled from the Solidity source (run `nx run contracts:gen-abi` if this fails)', () => {
    expect(JSON.parse(JSON.stringify(invoiceManagerAbi))).toEqual(normalizedAbi());
  });
});
