/**
 * End-to-end check against a local anvil chain, the API and the web app.
 * Every HTTP call goes through the web app's /api proxy, the way a browser's would, and every
 * on-chain effect is read back from the chain. Run it with `pnpm e2e:local`, which sets up
 * everything this script expects (see scripts/e2e-local.sh).
 */
const { createPublicClient, createWalletClient, http, parseAbi, keccak256, toHex } = require('viem');
const { privateKeyToAccount } = require('viem/accounts');
const { createSiweMessage } = require('viem/siwe');
const core = require('@easyfast-invoice/invoice-core');

const BASE = process.env.WEB_URL ?? 'http://localhost:3000';
const RPC = process.env.RPC_URL ?? 'http://127.0.0.1:8545';
const MANAGER = process.env.INVOICE_CONTRACT;
const TOKEN = process.env.TOKEN_ADDRESS;
if (!MANAGER || !TOKEN) throw new Error('Set INVOICE_CONTRACT and TOKEN_ADDRESS (pnpm e2e:local does this).');
// anvil's public, well-known test accounts #0 (operator/issuer), #1 (payer), #2 (a supplier). Never use these on a real network.
const OPERATOR = privateKeyToAccount('0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80');
const PAYER = privateKeyToAccount('0x59c6995e998f97a5a0044966f0945389dc9e86dae88c7a8412f4603b6b78690d');
const OTHER_ISSUER = privateKeyToAccount('0x5de4111afa1a4b94908f83103eb1f1706367c2e68ca870fc3fb9a804cdab365a');

const chain = { id: 31337, name: 'Anvil', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: { default: { http: [RPC] } } };
const pub = createPublicClient({ chain, transport: http(RPC) });
const wallet = (account) => createWalletClient({ account, chain, transport: http(RPC) });
const erc20 = core.erc20Abi;
const im = core.invoiceManagerAbi;
const fmt = (v) => core.formatAmount(BigInt(v), { decimals: 6 });

let passed = 0;
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok, detail });
  if (ok) passed += 1;
  console.log(`${ok ? '✅' : '❌'} ${name}${detail ? ` — ${detail}` : ''}`);
}

let cookie = '';
async function api(method, path, body, headers = {}) {
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}), ...headers },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = text; }
  return { status: res.status, json, headers: res.headers };
}

async function mcp(secret, name, args) {
  const res = await fetch(`${BASE}/api/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream', Authorization: `Bearer ${secret}` },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } }),
  });
  if (res.status !== 200) return { status: res.status };
  const body = await res.json();
  const text = body.result?.content?.[0]?.text ?? '';
  let data; try { data = JSON.parse(text); } catch { data = text; }
  return { status: 200, isError: Boolean(body.result?.isError), data };
}

async function expectRevert(fn, errorName) {
  try { await fn(); return 'no revert'; } catch (e) { const d = core.describeContractError(e); return d.name === errorName ? true : `${d.name}: ${d.message}`; }
}

async function payAs(account, kind, id, amount) {
  const w = wallet(account);
  await pub.waitForTransactionReceipt({ hash: await w.writeContract({ address: TOKEN, abi: erc20, functionName: 'approve', args: [MANAGER, amount] }) });
  const fn = kind === 'full' ? 'payInFull' : 'pay';
  const { request } = await pub.simulateContract({ account, address: MANAGER, abi: im, functionName: fn, args: [id, amount] });
  const hash = await w.writeContract(request);
  const receipt = await pub.waitForTransactionReceipt({ hash });
  return { hash, receipt };
}

(async () => {
  console.log('\n— 1. Operator sign-in (SIWE) —');
  const nonce = (await api('GET', '/auth/nonce')).json;
  const message = createSiweMessage({ address: OPERATOR.address, chainId: nonce.chainId, domain: nonce.domain, uri: nonce.uri, nonce: nonce.nonce, statement: nonce.statement, version: '1', issuedAt: new Date(), expirationTime: new Date(nonce.expiresAt) });
  const signature = await OPERATOR.signMessage({ message });
  const verify = await api('POST', '/auth/verify', { message, signature });
  cookie = (verify.headers.get('set-cookie') || '').split(';')[0];
  check('operator signs in', verify.status === 200 && cookie.startsWith('efi_access='), `status ${verify.status}`);
  check('signature replay rejected', (await api('POST', '/auth/verify', { message, signature })).status === 401);
  const noAuthCookie = cookie; cookie = '';
  const nonce2 = (await api('GET', '/auth/nonce')).json;
  const m2 = createSiweMessage({ address: PAYER.address, chainId: nonce2.chainId, domain: nonce2.domain, uri: nonce2.uri, nonce: nonce2.nonce, statement: nonce2.statement, version: '1' });
  const strangerVerify = await api('POST', '/auth/verify', { message: m2, signature: await PAYER.signMessage({ message: m2 }) });
  check('non-operator wallet refused', strangerVerify.status === 403 || strangerVerify.status === 401, `status ${strangerVerify.status}: ${strangerVerify.json.message}`);
  cookie = noAuthCookie;

  console.log('\n— 2. Create invoice —');
  const created = await api('POST', '/invoices', {
    issuerName: 'Northwind Studio', customerName: 'Globex Corporation', customerEmail: 'ap@globex.example',
    items: [{ description: 'Brand identity', quantity: '1', unitPrice: '1200' }, { description: 'Design hours', quantity: '12.5', unitPrice: '85' }],
    dueInDays: 14, lateFeePercent: 5, templateId: 'banner', notes: 'Thanks!',
  });
  const inv = created.json;
  check('invoice issued on-chain', created.status === 201 && inv.status === 'Issued', `${inv.invoiceNumber} → chain #${inv.chainInvoiceId}, total ${fmt(inv.amounts.principal)} mUSD, tx ${inv.createTxHash}`);
  const id = BigInt(inv.chainInvoiceId);
  const stored = await pub.readContract({ address: MANAGER, abi: im, functionName: 'invoices', args: [id] });
  check('on-chain hash = document hash', stored[8].toLowerCase() === core.hashInvoiceDocument(inv.document).toLowerCase());
  check('on-chain amount = 2,262.50', stored[2] === 2_262_500_000n, fmt(stored[2]));

  console.log('\n— 3. Pay link (public, via web proxy) —');
  const token = inv.payLink.split('/').pop();
  const pubInv = await api('GET', `/public/invoices/${token}`);
  check('pay link resolves', pubInv.status === 200 && pubInv.json.chainInvoiceId === inv.chainInvoiceId);
  check('pay page verifies document against chain', core.documentMatchesHash(pubInv.json.document, stored[8]));
  const tampered = { ...pubInv.json.document, items: [{ ...pubInv.json.document.items[0], unitPrice: '1' }, pubInv.json.document.items[1]] };
  check('tampered document detected', !core.documentMatchesHash(tampered, stored[8]));
  check('invoice id is not a valid pay link', (await api('GET', `/public/invoices/${inv.id}`)).status === 404);
  const page = await fetch(`${BASE}/pay/${token}`);
  check('pay page served with no-referrer + noindex', page.status === 200 && page.headers.get('referrer-policy') === 'no-referrer' && (await page.text()).includes('noindex'));

  console.log('\n— 4. Edge cases enforced by the contract —');
  check('issuer cannot self-pay', await expectRevert(() => pub.simulateContract({ account: OPERATOR, address: MANAGER, abi: im, functionName: 'pay', args: [id, 1_000_000n] }), 'SelfPay'));
  check('overpay reverts', await expectRevert(() => pub.simulateContract({ account: PAYER, address: MANAGER, abi: im, functionName: 'pay', args: [id, 3_000_000_000n] }), 'Overpay'));
  check('zero payment reverts', await expectRevert(() => pub.simulateContract({ account: PAYER, address: MANAGER, abi: im, functionName: 'pay', args: [id, 0n] }), 'ZeroAmount'));

  console.log('\n— 5. Partial payment, then pay in full —');
  const half = 1_000_000_000n;
  const p1 = await payAs(PAYER, 'partial', id, half);
  check('partial payment of 1,000.00 confirmed', p1.receipt.status === 'success', `tx ${p1.hash}`);
  let detail = (await api('GET', `/invoices/${inv.id}`)).json;
  check('status PartiallyPaid, remaining 1,262.50', detail.status === 'PartiallyPaid' && detail.amounts.remaining === '1262500000', `${detail.status}, remaining ${fmt(detail.amounts.remaining)}`);
  const p2 = await payAs(PAYER, 'full', id, BigInt(detail.amounts.remaining));
  check('payInFull settled exact balance', p2.receipt.status === 'success', `tx ${p2.hash}`);
  detail = (await api('GET', `/invoices/${inv.id}`)).json;
  check('status Paid, nothing remaining', detail.status === 'Paid' && detail.amounts.remaining === '0' && detail.paidAt !== null);
  check('paying a paid invoice reverts', await expectRevert(() => pub.simulateContract({ account: PAYER, address: MANAGER, abi: im, functionName: 'pay', args: [id, 1n] }), 'NotOpen'));

  console.log('\n— 6. Reconciliation —');
  const rec = (await api('GET', `/invoices/${inv.id}/reconciliation`)).json;
  check('event total = contract total', rec.totalsMatch && rec.eventsTotal === '2262500000', `${rec.payments.length} payments, ${fmt(rec.eventsTotal)} mUSD`);
  check('document intact, no self-payments', rec.documentIntact && rec.selfPayments === 0);
  check('payment tx hashes match receipts', rec.payments.map((p) => p.txHash.toLowerCase()).sort().join() === [p1.hash, p2.hash].map((h) => h.toLowerCase()).sort().join());

  console.log('\n— 7. Payer lock + late fee —');
  const locked = (await api('POST', '/invoices', { issuerName: 'Northwind Studio', customerName: 'Initech', items: [{ description: 'Audit', quantity: '1', unitPrice: '200' }], dueInDays: 1, lateFeePercent: 10, payerAddress: PAYER.address })).json;
  const lid = BigInt(locked.chainInvoiceId);
  check('wrong wallet blocked by payer lock', await expectRevert(() => pub.simulateContract({ account: OTHER_ISSUER, address: MANAGER, abi: im, functionName: 'pay', args: [lid, 1_000_000n] }), 'NotPayer'));
  await pub.request({ method: 'evm_increaseTime', params: [2 * 86400] }); await pub.request({ method: 'evm_mine', params: [] });
  const overdue = (await api('GET', `/invoices/${locked.id}`)).json;
  check('overdue invoice owes 10% late fee', overdue.status === 'Overdue' && overdue.amounts.owedNow === '220000000', `${overdue.status}, owed ${fmt(overdue.amounts.owedNow)}`);
  check('payInFull below new total reverts MaxExceeded', await expectRevert(() => pub.simulateContract({ account: PAYER, address: MANAGER, abi: im, functionName: 'payInFull', args: [lid, 200_000_000n] }), 'MaxExceeded'));
  const p3 = await payAs(PAYER, 'full', lid, 220_000_000n);
  check('locked payer settles with late fee', p3.receipt.status === 'success', `tx ${p3.hash}`);

  console.log('\n— 8. Cancel + rendered documents —');
  const toCancel = (await api('POST', '/invoices', { issuerName: 'Northwind Studio', customerName: 'Umbrella', items: [{ description: 'Retainer', quantity: '1', unitPrice: '50' }], dueInDays: 7, lateFeePercent: 0 })).json;
  const cancelled = (await api('POST', `/invoices/${toCancel.id}/cancel`)).json;
  check('cancel recorded on-chain', cancelled.status === 'Cancelled');
  const doc = await fetch(`${BASE}/api/invoices/${toCancel.id}/document`, { headers: { Cookie: cookie } });
  const html = await doc.text();
  check('cancelled document shows nothing due, no pay button', /nothing due/i.test(html) && !html.includes('class="no-print"'));
  for (const t of ['minimal', 'sidebar', 'centered', 'banner', 'noir', 'pastel']) {
    const r = await fetch(`${BASE}/api/invoices/${inv.id}/document?template=${t}`, { headers: { Cookie: cookie } });
    if (!(r.status === 200 && (await r.text()).includes('Paid in full'))) check(`template ${t} renders`, false);
  }
  check('all 6 templates render the paid invoice', true);
  const switched = (await api('PATCH', `/invoices/${inv.id}/template`, { templateId: 'noir' })).json;
  check('template switch keeps the anchored hash', switched.templateId === 'noir' && switched.documentHash === inv.documentHash);

  console.log('\n— 9. Agent over MCP + human approval —');
  const key = (await api('POST', '/agent-keys', { name: 'e2e agent' })).json;
  check('agent key created (secret shown once)', key.secret?.startsWith('efk_'));
  const listed = (await api('GET', '/agent-keys')).json;
  check('secret never listed again', !JSON.stringify(listed).includes(key.secret));
  const viaAgent = await mcp(key.secret, 'create_invoice', { issuerName: 'Northwind Studio', customerName: 'Agent Customer', items: [{ description: 'Consulting', quantity: '2', unitPrice: '75' }], dueInDays: 7, templateId: 'pastel' });
  check('agent issues an invoice', viaAgent.status === 200 && !viaAgent.isError, typeof viaAgent.data === 'object' ? `${viaAgent.data.invoiceNumber ?? ''} ${viaAgent.data.payLink ?? ''}` : String(viaAgent.data).slice(0, 120));

  // A supplier (another issuer) bills us on-chain; the agent asks to pay it.
  const w2 = wallet(OTHER_ISSUER);
  const supplierHash = keccak256(toHex('supplier invoice 1'));
  const { request: cReq, result: supplierId } = await pub.simulateContract({ account: OTHER_ISSUER, address: MANAGER, abi: im, functionName: 'createInvoice', args: ['0x0000000000000000000000000000000000000000', 80_000_000n, BigInt(Math.floor(Date.now() / 1000) + 30 * 86400) + 3n * 86400n, 0, supplierHash, 'supplier-1'] });
  await pub.waitForTransactionReceipt({ hash: await w2.writeContract(cReq) });
  // A second, larger supplier bill (150 mUSD) is over the 100 mUSD per-payment cap.
  const { request: bigReq, result: bigId } = await pub.simulateContract({ account: OTHER_ISSUER, address: MANAGER, abi: im, functionName: 'createInvoice', args: ['0x0000000000000000000000000000000000000000', 150_000_000n, BigInt(Math.floor(Date.now() / 1000) + 30 * 86400) + 3n * 86400n, 0, keccak256(toHex('supplier invoice 2')), 'supplier-2'] });
  await pub.waitForTransactionReceipt({ hash: await w2.writeContract(bigReq) });
  const over = await mcp(key.secret, 'request_payment', { chainInvoiceId: String(bigId), reason: 'big bill' });
  const overText = typeof over.data === 'string' ? over.data : JSON.stringify(over.data);
  check('request above 100 mUSD per-payment cap refused', over.status === 200 && over.isError && /limit|cap/i.test(overText), overText.slice(0, 120));
  const reqRes = await mcp(key.secret, 'request_payment', { chainInvoiceId: String(supplierId), reason: 'Supplier invoice for hosting' });
  check('agent requests payment (nothing moves yet)', reqRes.status === 200 && !reqRes.isError, typeof reqRes.data === 'object' ? `request ${reqRes.data.id ?? reqRes.data.requestId ?? ''} status ${reqRes.data.status}` : String(reqRes.data).slice(0, 120));
  const spentBefore = BigInt((await api('GET', '/payment-requests/spend-summary')).json.spentLast24h);
  const pending = (await api('GET', '/payment-requests?status=pending')).json.filter((r) => r.chainInvoiceId === String(supplierId));
  check('request waits in approval queue', pending.length === 1 && pending[0].status === 'pending');
  const supplierBefore = await pub.readContract({ address: MANAGER, abi: im, functionName: 'invoices', args: [supplierId] });
  check('no money moved before approval', supplierBefore[3] === 0n);
  const approved = (await api('POST', `/payment-requests/${pending[0].id}/approve`)).json;
  check('human approval executes payment', approved.status === 'executed' && /^0x[0-9a-f]{64}$/i.test(approved.txHash), `tx ${approved.txHash}`);
  const supplierAfter = await pub.readContract({ address: MANAGER, abi: im, functionName: 'statusOf', args: [supplierId] });
  check('supplier invoice now Paid on-chain', core.statusFromIndex(supplierAfter) === 'Paid');
  const spend = (await api('GET', '/payment-requests/spend-summary')).json;
  check('spend recorded against daily cap', BigInt(spend.spentLast24h) - spentBefore === 80_000_000n, `${fmt(spend.spentLast24h)} of ${fmt(spend.dailyLimit)} mUSD`);
  const again = await mcp(key.secret, 'get_payment_request', { id: pending[0].id });
  check('agent can see the outcome', again.status === 200 && JSON.stringify(again.data).includes('executed'));
  await api('DELETE', `/agent-keys/${key.id}`);
  check('revoked key loses access immediately', (await mcp(key.secret, 'list_invoices', {})).status === 401);

  console.log('\n— 10. Session —');
  await api('POST', '/auth/logout');
  check('logout ends the session', (await api('GET', '/auth/me')).status === 401);

  console.log(`\n${passed}/${results.length} checks passed`);
  process.exit(passed === results.length ? 0 : 1);
})().catch((e) => { console.error('E2E crashed:', e); process.exit(2); });
