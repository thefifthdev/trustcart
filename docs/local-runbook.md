# Local runbook

From a clean checkout to a working local stack.

```bash
nvm use                 # Node 20 (see .nvmrc)
make setup              # install deps, push SQLite schema, build the typed client

cp server/.env.example server/.env
cp web/.env.example web/.env.local

make dev                # API → http://localhost:4000, web → http://localhost:3000
```

## Smoke test the API

```bash
curl http://localhost:4000/health
curl -X POST http://localhost:4000/api/listings \
  -H 'content-type: application/json' \
  -d '{"title":"Logo pack","description":"Demo","price":"50000000"}'
curl http://localhost:4000/api/listings
```

## Smoke test the contract (testnet)

```bash
stellar contract invoke --id CDRJORPUFXD54OEE4ZIMYN7WPXZCRVYPO7F5UCRT4SNSKMT5PPIBGK36 \
  --source trustcart-deployer --network testnet -- listing_count
```

## Run the test suites

```bash
cargo test            # contract (26 tests)
pnpm test             # server API (vitest + supertest)
```

## Troubleshooting

- **Wallet won't connect** — make sure Freighter is set to **Testnet** and the
  account is funded (friendbot).
- **`reference-types not enabled` on deploy** — build with `stellar contract
  build`, not `cargo build --target wasm32-unknown-unknown`.
- **Empty listing list — the indexer (`server/`) is optional; the app still reads
  listings directly from the contract.
