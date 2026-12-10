import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { isClientFacing } from '../../common/errors/domain-errors';

const json = (value: unknown) =>
  JSON.stringify(value, (_key, v) => (typeof v === 'bigint' ? v.toString() : v), 2);

export function textResult(value: unknown): CallToolResult {
  return { content: [{ type: 'text', text: typeof value === 'string' ? value : json(value) }] };
}

export function errorResult(text: string): CallToolResult {
  return { content: [{ type: 'text', text }], isError: true };
}

/**
 * Maps known domain errors to MCP `isError` results so the model can correct itself.
 * Unexpected errors rethrow (protocol-level failure).
 */
export async function runTool(fn: () => Promise<CallToolResult>): Promise<CallToolResult> {
  try {
    return await fn();
  } catch (error) {
    if (isClientFacing(error)) return errorResult(error.message);
    throw error;
  }
}
