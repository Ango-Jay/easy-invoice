import { Injectable } from '@nestjs/common';
import type { Invoice } from '@easyfast-invoice/shared-types';

@Injectable()
export class InvoicesService {
  // TODO: replace with a real persistence layer.
  findAll(): Invoice[] {
    return [];
  }
}
