import { formatAmount } from '@easyfast-invoice/invoice-core';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PolicyError } from '../../../common/errors/domain-errors';
import type { SpendLimits, SpendPolicy } from '../contracts/spend-policy';

/** Fixed per-payment and rolling 24h caps from PAY_MAX_PER_TX / PAY_MAX_PER_DAY. */
@Injectable()
export class CapsSpendPolicyProvider implements SpendPolicy {
  private readonly caps: SpendLimits;
  private readonly decimals: number;
  private readonly symbol: string;

  constructor(configService: ConfigService) {
    this.caps = {
      perPayment: configService.getOrThrow<bigint>('payments.maxPerTx'),
      daily: configService.getOrThrow<bigint>('payments.maxPerDay'),
    };
    this.decimals = configService.getOrThrow<number>('chain.tokenDecimals');
    this.symbol = configService.getOrThrow<string>('chain.tokenSymbol');
  }

  limits(): SpendLimits {
    return this.caps;
  }

  assertRequestAllowed(maxAmount: bigint): void {
    if (maxAmount > this.caps.perPayment) {
      throw new PolicyError(
        `This payment could be up to ${this.fmt(maxAmount)}, above the per-payment limit of ${this.fmt(this.caps.perPayment)}.`,
      );
    }
  }

  assertApprovalAllowed(committed: bigint): void {
    if (committed > this.caps.daily) {
      throw new PolicyError(
        `Approving this would bring agent payments in the last 24 hours to ${this.fmt(committed)}, above the daily limit of ${this.fmt(this.caps.daily)}.`,
      );
    }
  }

  private fmt(value: bigint) {
    return `${formatAmount(value, { decimals: this.decimals })} ${this.symbol}`;
  }
}
