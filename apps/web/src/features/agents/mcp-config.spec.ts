import { claudeCodeCommand, mcpJsonConfig, mcpUrl } from './mcp-config';

describe('mcp-config', () => {
  it('builds the MCP URL from the app origin', () => {
    expect(mcpUrl('https://invoices.example.com/')).toBe('https://invoices.example.com/api/mcp');
  });

  it('puts the key in an Authorization header, never in the URL', () => {
    const url = mcpUrl('http://localhost:3000');
    const command = claudeCodeCommand(url, 'efk_secret');
    expect(command).toBe(
      'claude mcp add --transport http easyfast-invoice http://localhost:3000/api/mcp --header "Authorization: Bearer efk_secret"',
    );
    const json = JSON.parse(mcpJsonConfig(url, 'efk_secret'));
    expect(json.mcpServers['easyfast-invoice']).toEqual({
      type: 'http',
      url,
      headers: { Authorization: 'Bearer efk_secret' },
    });
  });
});
