import { registerDecorator, type ValidationOptions } from 'class-validator';
import { isAddress } from 'viem';

/** Accepts checksummed or all-lowercase 0x addresses (rejects a wrong checksum). */
export function IsEvmAddress(options?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isEvmAddress',
      target: object.constructor,
      propertyName,
      options: { message: `${propertyName} must be a valid wallet address`, ...options },
      validator: {
        validate: (value: unknown) => typeof value === 'string' && isAddress(value),
      },
    });
  };
}
