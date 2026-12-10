import { IsString, Matches, MaxLength } from 'class-validator';

export class VerifySignatureDto {
  @IsString()
  @MaxLength(2000)
  message!: string;

  @IsString()
  @Matches(/^0x[0-9a-fA-F]+$/, { message: 'signature must be hex' })
  @MaxLength(20000)
  signature!: string;
}
