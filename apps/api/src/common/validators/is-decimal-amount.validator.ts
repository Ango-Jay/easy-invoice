import { registerDecorator, type ValidationOptions } from 'class-validator';

/** A non-negative decimal string with at most `maxDecimals` fractional digits. */
export function IsDecimalString(maxDecimals: number, options?: ValidationOptions) {
  const pattern = new RegExp(`^\\d+(\\.\\d{1,${maxDecimals}})?$`);
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isDecimalString',
      target: object.constructor,
      propertyName,
      options: {
        message: `${propertyName} must be a decimal number with at most ${maxDecimals} decimal places`,
        ...options,
      },
      validator: {
        validate: (value: unknown) => typeof value === 'string' && pattern.test(value),
      },
    });
  };
}
