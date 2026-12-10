export const MCP_SERVER_NAME = 'easyfast-invoice';

export function mcpUrl(origin: string): string {
  return `${origin.replace(/\/$/, '')}/api/mcp`;
}

/** `claude mcp add` command for Claude Code. */
export function claudeCodeCommand(url: string, secret: string): string {
  return `claude mcp add --transport http ${MCP_SERVER_NAME} ${url} --header "Authorization: Bearer ${secret}"`;
}

/** Generic JSON entry for MCP clients that take an `mcpServers` map. */
export function mcpJsonConfig(url: string, secret: string): string {
  return JSON.stringify(
    { mcpServers: { [MCP_SERVER_NAME]: { type: 'http', url, headers: { Authorization: `Bearer ${secret}` } } } },
    null,
    2,
  );
}
