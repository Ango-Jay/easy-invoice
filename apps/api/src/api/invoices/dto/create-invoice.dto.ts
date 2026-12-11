import { INVOICE_TEMPLATE_IDS, type CreateInvoiceRequest, type InvoiceTemplateId } from '@easyfast-invoice/shared-types';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { IsDecimalString } from '../../../common/validators/is-decimal-amount.validator';
import { IsEvmAddress } from '../../../common/validators/is-evm-address.validator';
import { MAX_LINE_ITEMS } from '../invoices.service';

export class LineItemDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  description!: string;

  @IsDecimalString(4)
  quantity!: string;

  @IsDecimalString(6)
  unitPrice!: string;
}

export class CreateInvoiceDto implements CreateInvoiceRequest {
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  customerName!: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(254)
  customerEmail?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  issuerName!: string;

  @ValidateNested({ each: true })
  @Type(() => LineItemDto)
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_LINE_ITEMS)
  items!: LineItemDto[];

  @IsInt()
  @Min(1)
  @Max(365)
  dueInDays!: number;

  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(20)
  lateFeePercent!: number;

  @IsOptional()
  @IsEvmAddress()
  payerAddress?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;

  @IsOptional()
  @IsIn(INVOICE_TEMPLATE_IDS)
  templateId?: InvoiceTemplateId;
}
