// Compiles the Solidity sources with solcjs (no Foundry needed) and returns ABIs.
const { readFileSync, readdirSync } = require('node:fs');
const { join } = require('node:path');
const solc = require('solc');

const root = join(__dirname, '..');

function collectSources(dir, prefix) {
  const sources = {};
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const rel = `${prefix}/${entry.name}`;
    if (entry.isDirectory()) Object.assign(sources, collectSources(`${dir}/${entry.name}`, rel));
    else if (entry.name.endsWith('.sol') && !entry.name.endsWith('.t.sol') && !entry.name.endsWith('.s.sol')) {
      sources[rel] = { content: readFileSync(join(root, dir, entry.name), 'utf8') };
    }
  }
  return sources;
}

function compile() {
  const input = {
    language: 'Solidity',
    sources: { ...collectSources('src', 'src'), ...collectSources('test/mocks', 'test/mocks') },
    settings: {
      optimizer: { enabled: true, runs: 200 },
      evmVersion: 'shanghai', // matches foundry.toml; Aevum has no MCOPY or TSTORE
      outputSelection: { '*': { '*': ['abi', 'evm.bytecode.object'] } },
    },
  };
  const output = JSON.parse(solc.compile(JSON.stringify(input)));
  const errors = (output.errors ?? []).filter((e) => e.severity === 'error');
  if (errors.length) throw new Error(errors.map((e) => e.formattedMessage).join('\n'));
  return output;
}

module.exports = { compile };

if (require.main === module) {
  const out = compile();
  const warnings = (out.errors ?? []).filter((e) => e.severity !== 'error');
  for (const w of warnings) console.warn(w.formattedMessage);
  const target = process.argv[2];
  if (target) {
    const [file, name] = target.split(':');
    console.log(JSON.stringify(out.contracts[file][name].abi, null, 2));
  } else {
    for (const [file, contracts] of Object.entries(out.contracts)) {
      for (const name of Object.keys(contracts)) console.log(`${file}:${name}`);
    }
  }
}
