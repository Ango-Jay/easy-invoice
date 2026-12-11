import { MAX_LATE_FEE_BPS, QUANTITY_DECIMALS, TOKEN_DECIMALS } from '@easyfast-invoice/invoice-core';
import { DEFAULT_INVOICE_TEMPLATE, INVOICE_TEMPLATE_IDS, type InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import { isAddress } from 'viem';
import * as yup from 'yup';

/** Mirrors the API's CreateInvoiceDto limits so errors show before submit. */
export const MAX_LINE_ITEMS = 100;
const MAX_LATE_FEE_PERCENT = MAX_LATE_FEE_BPS / 100;

const decimal = (places: number, label: string) =>
  yup
    .string()
    .trim()
    .required(`${label} is required`)
    .matches(new RegExp(`^\\d+(\\.\\d{1,${places}})?$`), `${label}: a number with up to ${places} decimals`);

const lineItemSchema = yup.object({
  description: yup.string().trim().required('Description is required').max(500),
  quantity: decimal(QUANTITY_DECIMALS, 'Quantity').test('positive', 'Quantity must be more than 0', (v) => Number(v) > 0),
  unitPrice: decimal(TOKEN_DECIMALS, 'Price'),
});

export const invoiceFormSchema = yup.object({
  issuerName: yup.string().trim().required('Your business name is required').max(200),
  customerName: yup.string().trim().required('Customer name is required').max(200),
  customerEmail: yup.string().trim().email('Enter a valid email').max(254).default(''),
  payerAddress: yup
    .string()
    .trim()
    .default('')
    .test('address', 'Enter a valid 0x address', (v) => !v || isAddress(v)),
  dueInDays: yup
    .number()
    .typeError('Enter a number of days')
    .integer('Whole days only')
    .min(1, 'At least 1 day')
    .max(365, 'At most 365 days')
    .required(),
  lateFeePercent: yup
    .number()
    .typeError('Enter a percentage')
    .min(0, 'Cannot be negative')
    .max(MAX_LATE_FEE_PERCENT, `At most ${MAX_LATE_FEE_PERCENT}%`)
    .test('dp', 'Up to 2 decimals', (v) => v === undefined || Math.abs(v * 100 - Math.round(v * 100)) < 1e-9)
    .required(),
  notes: yup.string().trim().max(2000).default(''),
  templateId: yup
    .mixed<InvoiceTemplateId>()
    .oneOf([...INVOICE_TEMPLATE_IDS])
    .default(DEFAULT_INVOICE_TEMPLATE)
    .required(),
  items: yup.array(lineItemSchema).min(1, 'Add at least one line item').max(MAX_LINE_ITEMS).required(),
});

export type InvoiceFormValues = yup.InferType<typeof invoiceFormSchema>;
