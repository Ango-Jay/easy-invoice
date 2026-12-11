#!/usr/bin/env bash
# Full local end-to-end run: fresh anvil chain + contracts + API + web, then scripts/e2e-local.cjs.
#
# It uses its own database (easyfast_invoice_e2e, recreated every run) and anvil's public
# test accounts, and does not read your apps/api/.env, so your dev data and keys are untouched.
# Everything it starts is stopped on exit.
#
# Needs: Docker (`docker compose up -d postgres`), Foundry (anvil, forge, cast), and free ports
# 8545, 3333 and 3000.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export PATH="$PATH:$HOME/.foundry/bin"

RPC_URL="http://127.0.0.1:8545"
DB_NAME="easyfast_invoice_e2e"
# anvil account #0: deploys the contracts, issues invoices and signs in as the operator.
DEPLOYER_KEY="0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80"
DEPLOYER_ADDR="0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266"
PAYER_ADDR="0x70997970C51812dc3A010C7d01b50e0d17dc79C8"   # anvil #1
SUPPLIER_ADDR="0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC" # anvil #2
LOGS="$(mktemp -d)"
PIDS=()

say() { printf '\n\033[1m▸ %s\033[0m\n' "$*"; }
fail() { printf '\033[31m✖ %s\033[0m\n' "$*" >&2; exit 1; }

cleanup() {
  for pid in "${PIDS[@]:-}"; do [ -n "$pid" ] && kill "$pid" 2>/dev/null || true; done
  # next start spawns a child server; make sure the port is released.
  for pid in $(lsof -ti tcp:3000 -sTCP:LISTEN 2>/dev/null || true); do
    for own in "${PIDS[@]:-}"; do [ "$pid" = "$own" ] && kill "$pid" 2>/dev/null || true; done
  done
  echo "Logs: $LOGS"
}
trap cleanup EXIT

for cmd in anvil forge cast docker node pnpm lsof; do
  command -v "$cmd" >/dev/null || fail "$cmd is not installed (Foundry: curl -L https://foundry.paradigm.xyz | bash && foundryup)"
done
for port in 8545 3333 3000; do
  lsof -ti "tcp:$port" -sTCP:LISTEN >/dev/null 2>&1 && fail "Port $port is in use. Stop whatever is running there (e.g. pnpm dev, anvil) and retry."
done
docker compose ps --status running postgres 2>/dev/null | grep -q postgres || fail "Postgres is not running: docker compose up -d postgres"

say "Building api and web"
pnpm nx run-many -t build -p api web --output-style=static >"$LOGS/build.log" 2>&1 || fail "Build failed, see $LOGS/build.log"

say "Resetting database $DB_NAME"
docker compose exec -T postgres psql -q -U easyfast -d postgres -c "DROP DATABASE IF EXISTS $DB_NAME WITH (FORCE)" -c "CREATE DATABASE $DB_NAME" >/dev/null

say "Starting anvil and deploying contracts"
anvil --port 8545 --hardfork shanghai >"$LOGS/anvil.log" 2>&1 &
PIDS+=($!)
for _ in $(seq 1 20); do cast chain-id --rpc-url "$RPC_URL" >/dev/null 2>&1 && break; sleep 0.5; done
DEPLOY_OUT="$(cd packages/contracts && MINT_TO="$PAYER_ADDR" forge script script/Deploy.s.sol:Deploy \
  --rpc-url "$RPC_URL" --private-key "$DEPLOYER_KEY" --broadcast 2>&1)" || { echo "$DEPLOY_OUT"; fail "Deploy failed"; }
rm -rf packages/contracts/broadcast packages/contracts/cache
TOKEN_ADDRESS="$(echo "$DEPLOY_OUT" | awk '/MockUSD:/ {print $2}')"
INVOICE_CONTRACT="$(echo "$DEPLOY_OUT" | awk '/InvoiceManager:/ {print $2}')"
[ -n "$TOKEN_ADDRESS" ] && [ -n "$INVOICE_CONTRACT" ] || fail "Could not read deployed addresses"
echo "MockUSD        $TOKEN_ADDRESS"
echo "InvoiceManager $INVOICE_CONTRACT"
for addr in "$DEPLOYER_ADDR" "$SUPPLIER_ADDR"; do
  cast send "$TOKEN_ADDRESS" 'mint(address,uint256)' "$addr" 10000000000 --rpc-url "$RPC_URL" --private-key "$DEPLOYER_KEY" >/dev/null
done

say "Starting API and web"
env \
  NODE_ENV=development PORT=3333 CLIENT_BASE_URL=http://localhost:3000 CORS_ALLOWED_ORIGINS=http://localhost:3000 \
  DATABASE_HOST=localhost DATABASE_PORT=5432 DATABASE_USER=easyfast DATABASE_PASSWORD=easyfast \
  DATABASE_NAME="$DB_NAME" DATABASE_RUN_MIGRATIONS=true \
  JWT_ACCESS_SECRET="$(node -e "process.stdout.write(require('crypto').randomBytes(32).toString('hex'))")" \
  OPERATOR_ADDRESSES="$DEPLOYER_ADDR" \
  CHAIN_ID=31337 CHAIN_NAME=Anvil RPC_URL="$RPC_URL" PUBLIC_RPC_URL= BLOCK_EXPLORER_URL= \
  INVOICE_CONTRACT="$INVOICE_CONTRACT" TOKEN_ADDRESS="$TOKEN_ADDRESS" TOKEN_SYMBOL=mUSD TOKEN_DECIMALS=6 \
  LOG_SCAN_BLOCK_RANGE=5000 SIGNER_DRIVER=local-key ISSUER_PRIVATE_KEY="$DEPLOYER_KEY" \
  PAY_MAX_PER_TX=100 PAY_MAX_PER_DAY=500 PAYMENT_REQUEST_TTL_HOURS=24 \
  node apps/api/dist/main.js >"$LOGS/api.log" 2>&1 &
PIDS+=($!)
(cd apps/web && API_URL=http://localhost:3333 exec ./node_modules/.bin/next start -p 3000) >"$LOGS/web.log" 2>&1 &
PIDS+=($!)
for _ in $(seq 1 60); do curl -sf http://localhost:3000/api/health >/dev/null 2>&1 && break; sleep 1; done
curl -sf http://localhost:3000/api/health >/dev/null || fail "API/web did not start, see $LOGS/api.log and $LOGS/web.log"

say "Running end-to-end checks"
NODE_PATH="$ROOT/apps/api/node_modules:$ROOT/node_modules" \
  RPC_URL="$RPC_URL" INVOICE_CONTRACT="$INVOICE_CONTRACT" TOKEN_ADDRESS="$TOKEN_ADDRESS" \
  node scripts/e2e-local.cjs
