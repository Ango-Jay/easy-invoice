// Regenerates the typed ABI consumed by the API and web app from the Solidity source.
// Run: pnpm nx run contracts:gen-abi
const { writeFileSync } = require('node:fs');
const { join } = require('node:path');
const { compile } = require('./compile.cjs');

const TARGET = join(__dirname, '../../invoice-core/src/lib/abi/invoice-manager.abi.ts');

function stripInternalTypes(node) {
  if (Array.isArray(node)) return node.map(stripInternalTypes);
  if (node && typeof node === 'object') {
    const out = {};
    for (const [k, v] of Object.entries(node)) if (k !== 'internalType') out[k] = stripInternalTypes(v);
    return out;
  }
  return node;
}

function normalizedAbi() {
  const abi = compile().contracts['src/InvoiceManager.sol'].InvoiceManager.abi;
  return stripInternalTypes(abi);
}

function render(abi) {
  return `// Generated from packages/contracts/src/InvoiceManager.sol by \`nx run contracts:gen-abi\`. Do not edit.\n\nexport const invoiceManagerAbi = ${JSON.stringify(abi, null, 2)} as const;\n`;
}

module.exports = { normalizedAbi, render, TARGET };

if (require.main === module) {
  writeFileSync(TARGET, render(normalizedAbi()));
  console.log(`Wrote ${TARGET}`);
}
