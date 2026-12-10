import type { CreateAgentKeyRequest } from '@easyfast-invoice/shared-types';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateAgentKeyDto implements CreateAgentKeyRequest {
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  name!: string;
}
