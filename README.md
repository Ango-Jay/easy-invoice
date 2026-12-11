# EasyFast Invoice

Issue invoices on-chain, get paid in a stablecoin through a pay link, and let AI agents help over MCP, with a human approving every payment an agent asks for.

It is an [Nx](https://nx.dev) monorepo using pnpm workspaces.

## Layout

| Path                     | Project        | What it is |
| ------------------------ | -------------- | ---------- |
| `apps/api`               | `api`          | NestJS API under `/api`: wallet sign-in, invoices, public pay data, agent keys, the payment approval queue, and the MCP endpoint. |
| `apps/web`               | `web`          | Next.js app: the operator dashboard (`/dashboard`) and the public pay page (`/pay/<token>`). |
| `packages/contracts`     | `contracts`    | `InvoiceManager.sol` with Foundry tests and a deploy script. |
| `packages/invoice-core`  | `invoice-core` | Domain logic used by both apps: money parsing and formatting, line-item totals, the canonical document hash, the ABI, and contract error messages. |
| `packages/shared-types`  | `shared-types` | Request and response types shared by the API and the web app. |

### Ports and adapters

Anything external sits behind a port, which is a `contracts/<name>.ts` file exporting a `Symbol` token and an interface. Implementations live in `providers/`. Services depend only on the port, and tests swap in the in-memory providers.

| Port | Implementations |
| ---- | --------------- |
| `INVOICE_LEDGER` (chain reads/writes) | `EvmInvoiceLedger` (viem), `InMemoryInvoiceLedger` |
| `TRANSACTION_SIGNER` | `LocalKeySigner` (`SIGNER_DRIVER=local-key`); a KMS signer fits the same interface |
| `INVOICE_REPOSITORY`, `PAYMENT_REQUEST_REPOSITORY`, `AGENT_KEY_REPOSITORY`, `AUTH_NONCE_STORE` | TypeORM / in-memory |
| `SIGNATURE_VERIFIER` | `ViemSiweVerifier` |
| `SPEND_POLICY` | `CapsSpendPolicy` (per-payment and rolling 24h caps) |
| `INVOICE_RENDERER` | `HtmlInvoiceRenderer` |
| Web: `WalletAdapter` | `InjectedWalletAdapter` (EIP-1193). WalletConnect and others plug into `WalletProvider`. |

## Getting started (local chain)

You need Node 24, pnpm 9, Docker, and [Foundry](https://book.getfoundry.sh/getting-started/installation) (`curl -L https://foundry.paradigm.xyz | bash && foundryup`).

```sh
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

docker compose up -d postgres         # Postgres 16 on :5432
anvil                                 # in a separate terminal: local chain on :8545
```

Deploy the contracts. Leaving `TOKEN_ADDRESS` unset deploys a MockUSD token and mints 1,000,000 of it to `MINT_TO`. The command below uses anvil's two well-known test accounts: #0 deploys and issues invoices, #1 pays them.

```sh
RPC_URL=http://127.0.0.1:8545 \
DEPLOYER_PRIVATE_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80 \
MINT_TO=0x70997970C51812dc3A010C7d01b50e0d17dc79C8 \
pnpm nx run contracts:deploy
```

Copy the logged `MockUSD` and `InvoiceManager` addresses into `TOKEN_ADDRESS` and `INVOICE_CONTRACT` in `apps/api/.env`. Then fill in:

- `ISSUER_PRIVATE_KEY`: anvil key #0 is fine locally.
- `JWT_ACCESS_SECRET`: generate it with `openssl rand -hex 32`.
- `OPERATOR_ADDRESSES`: the wallets allowed to sign in to the dashboard.

Then run the app:

```sh
pnpm nx run api:migration-run         # also runs on API start while DATABASE_RUN_MIGRATIONS=true
pnpm dev                              # api on :3333, web on :3000
```

Open http://localhost:3000 and sign in with an operator wallet. To try a payment:

1. Add the anvil network to your browser wallet and import account #1.
2. Open an invoice's pay link with account #1 selected.
3. Pay part of it, then pay the rest.

The issuing wallet cannot pay its own invoices: the contract rejects it.

### Aevum testnet

QDay Aevum Testnet: chain ID 44005, RPC `https://rpc-test.qday.info`, explorer `https://explorer-test.qday.info`, gas token tQDAY, payment token tUSD8 (`0x456569838f1d43009A91ebA4263147Afd7233483`, 6 decimals). The comments in `apps/api/.env.example` list the values to set.

Things that differ from a local anvil chain:

- **Shanghai EVM.** Aevum rejects `MCOPY` and `TSTORE`/`TLOAD`, so the contracts are compiled with `evm_version = "shanghai"` (`foundry.toml`) and the local e2e runs anvil with `--hardfork shanghai` to match.
- **Logs.** `eth_getLogs` covers at most 1,000 blocks per call: keep `LOG_SCAN_BLOCK_RANGE` at 1000 or lower.
- **Gas price.** `eth_gasPrice` can hang on the public RPC. The API uses EIP-1559 fees by default, which avoids it. Set `TX_TYPE=legacy` to send type-0 transactions at a fixed `LEGACY_GAS_PRICE_GWEI` instead.

Fund the issuer from the faucet: join the [QDay Discord](https://discord.gg/bYPhjmrSfK), react ✅ in `#verify`, then run `/faucet <issuer address>` (1 tQDAY + 5 tUSD8, once per account). Payers need tQDAY for gas and tUSD8 to pay with, so fund a second wallet the same way.

Deploy with `TOKEN_ADDRESS` set, so no mock token is created. Loading the env file keeps the key out of your shell history:

```sh
cd packages/contracts
set -a; source ../../apps/api/.env.aevum; set +a      # or wherever your Aevum API env lives
forge script script/Deploy.s.sol:Deploy --rpc-url "$RPC_URL" \
  --private-key "$ISSUER_PRIVATE_KEY" --broadcast --legacy --with-gas-price 2gwei
```

Put the logged `InvoiceManager` address in `INVOICE_CONTRACT`, and add `https://rpc-test.qday.info` to `CSP_CONNECT_SRC` in `apps/web/.env`.

`PUBLIC_RPC_URL` is the RPC the browser uses on the pay page. It must not be a keyed RPC URL. Add its origin to `CSP_CONNECT_SRC` in the web env.

## Security model

- **Keys.** The issuer's private key exists only in the API's environment. The web app never handles keys: payers sign in their own wallet. `.env` files are gitignored.
- **Dashboard sign-in.** Sign-In with Ethereum: a single-use nonce, the domain is checked, and the address must be in `OPERATOR_ADDRESSES`. The session is an httpOnly, SameSite=Strict cookie backed by a server-side session, so logout revokes it immediately.
- **Pay links.**
  - Each link uses a random 24-byte token, not the invoice id, so invoices can't be enumerated.
  - The pay page recomputes the document hash and compares it with the `metadataHash` stored on-chain. If they differ, it hides the line items and blocks payment.
  - Pages send `Referrer-Policy: no-referrer` and `noindex`.
- **Payments.**
  - The contract rejects self-payment, overpayment, and payments from anyone other than a locked payer.
  - `payInFull(id, maxAmount)` settles the exact balance at execution time, so a late fee that lands mid-transaction can't cause an overpayment.
- **Agents.**
  - Agent keys are stored only as sha256 hashes.
  - `request_payment` only creates a pending request. An operator approves it in **Approvals**, and the server then checks again: the invoice is still open, the request hasn't expired, and the per-payment and daily caps (`PAY_MAX_PER_TX`, `PAY_MAX_PER_DAY`) still hold.

## Connecting an agent (MCP)

In **Settings → Agent keys**, create a key. It is shown only once. Then add the server:

```sh
claude mcp add --transport http easyfast-invoice http://localhost:3000/api/mcp \
  --header "Authorization: Bearer efk_…"
```

Tools: `create_invoice`, `get_invoice`, `list_invoices`, `reconcile_invoice`, `cancel_invoice` (requires `confirm: true`), `request_payment`, `get_payment_request`.

## Common commands

```sh
pnpm dev                                    # api + web
pnpm nx run-many -t lint typecheck test build
pnpm nx run contracts:forge-test            # Solidity tests (needs Foundry)
pnpm e2e:local                              # full local run: anvil + contracts + API + web, 43 checks
pnpm nx run contracts:gen-abi               # regenerate the TS ABI after changing the contract
pnpm nx run api:migration-generate --name=AddThing   # then add it to src/database/migrations.ts
pnpm nx run api:migration-run
pnpm nx run api:migration-revert
pnpm nx affected -t test
```

`pnpm e2e:local` needs Docker Postgres and Foundry, and ports 8545, 3333 and 3000 free. It deploys fresh contracts to a new anvil chain, runs the API against its own `easyfast_invoice_e2e` database (your dev data and `.env` are not used), and goes through sign-in, issuing, partial and full payment, payer lock, late fee, reconciliation, templates, an agent payment request with human approval, key revocation and logout. Everything it starts is stopped at the end.

The `contracts` jest test compiles the contract with solc and fails if the TypeScript ABI in `invoice-core` has drifted.
