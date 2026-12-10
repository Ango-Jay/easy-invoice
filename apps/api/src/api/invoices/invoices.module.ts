import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { INVOICE_RENDERER } from './contracts/invoice-renderer';
import { INVOICE_REPOSITORY } from './contracts/invoice.repository';
import { InvoiceEntity } from './entities/invoice.entity';
import { InvoicesController } from './invoices.controller';
import { InvoicesService } from './invoices.service';
import { HtmlInvoiceRenderer } from './providers/html-invoice.renderer';
import { TypeOrmInvoiceRepository } from './providers/typeorm-invoice.repository';

@Module({
  imports: [TypeOrmModule.forFeature([InvoiceEntity]), AuthModule],
  controllers: [InvoicesController],
  providers: [
    TypeOrmInvoiceRepository,
    HtmlInvoiceRenderer,
    { provide: INVOICE_REPOSITORY, useExisting: TypeOrmInvoiceRepository },
    { provide: INVOICE_RENDERER, useExisting: HtmlInvoiceRenderer },
    InvoicesService,
  ],
  exports: [InvoicesService],
})
export class InvoicesModule {}
