import * as Joi from 'joi';

const ADDRESS = /^0x[a-fA-F0-9]{40}$/;
const PRIVATE_KEY = /^0x[a-fA-F0-9]{64}$/;
const DECIMAL = /^\d+(\.\d{1,6})?$/;

export const envValidationSchema = Joi.object({
  PORT: Joi.number().port().default(3333),
  NODE_ENV: Joi.string()
    .valid('development', 'production', 'test')
    .default('development'),
  CLIENT_BASE_URL: Joi.string().uri().default('http://localhost:3000'),
  CORS_ALLOWED_ORIGINS: Joi.string().default('http://localhost:3000'),

  DATABASE_HOST: Joi.string().required(),
  DATABASE_PORT: Joi.number().port().default(5432),
  DATABASE_USER: Joi.string().required(),
  DATABASE_PASSWORD: Joi.string().required(),
  DATABASE_NAME: Joi.string().required(),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  ACCESS_TOKEN_TTL_SECONDS: Joi.number().integer().min(300).default(8 * 3600),
  OPERATOR_ADDRESSES: Joi.string()
    .custom((value: string, helpers) => {
      const bad = value
        .split(',')
        .map((a) => a.trim())
        .filter((a) => a && !ADDRESS.test(a));
      return bad.length ? helpers.error('any.invalid') : value;
    })
    .required()
    .messages({ 'any.invalid': 'OPERATOR_ADDRESSES must be comma-separated 0x addresses' }),

  CHAIN_ID: Joi.number().integer().positive().default(44005),
  CHAIN_NAME: Joi.string().default('Aevum Testnet'),
  RPC_URL: Joi.string().uri().required(),
  PUBLIC_RPC_URL: Joi.string().uri().optional().allow(''),
  BLOCK_EXPLORER_URL: Joi.string().uri().optional().allow(''),
  INVOICE_CONTRACT: Joi.string().pattern(ADDRESS).required(),
  TOKEN_ADDRESS: Joi.string()
    .pattern(ADDRESS)
    .default('0x456569838f1d43009A91ebA4263147Afd7233483'),
  TOKEN_SYMBOL: Joi.string().default('tUSD8'),
  TOKEN_DECIMALS: Joi.number().integer().min(0).max(18).default(6),
  // Aevum's RPC answers eth_getLogs for at most 1,000 blocks per call.
  LOG_SCAN_BLOCK_RANGE: Joi.number().integer().min(100).default(1000),
  // legacy sends type-0 transactions at a fixed LEGACY_GAS_PRICE_GWEI, so eth_gasPrice is never called.
  TX_TYPE: Joi.string().valid('eip1559', 'legacy').default('eip1559'),
  LEGACY_GAS_PRICE_GWEI: Joi.string()
    .pattern(/^\d+(\.\d{1,9})?$/)
    .default('2')
    .messages({ 'string.pattern.base': 'LEGACY_GAS_PRICE_GWEI must be a decimal number of gwei' }),

  SIGNER_DRIVER: Joi.string().valid('local-key').default('local-key'),
  ISSUER_PRIVATE_KEY: Joi.when('SIGNER_DRIVER', {
    is: 'local-key',
    then: Joi.string().pattern(PRIVATE_KEY).required(),
    otherwise: Joi.forbidden(),
  }),

  PAY_MAX_PER_TX: Joi.string().pattern(DECIMAL).default('100'),
  PAY_MAX_PER_DAY: Joi.string().pattern(DECIMAL).default('500'),
  PAYMENT_REQUEST_TTL_HOURS: Joi.number().integer().min(1).max(168).default(24),
});
