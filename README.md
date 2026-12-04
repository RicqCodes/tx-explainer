# Tx Explainer

Give it a transaction hash; an agent investigates it with read-only tools and explains in plain English what happened and who moved what. Spec: [SCOPE.md](SCOPE.md).

Read-only: no private keys, no signing, no sending. Tools read public RPC, Sourcify, 4byte and DefiLlama.

## Run

Node 22.18+ (runs `.ts` directly).

```
npm install
npm test
node src/cli.ts <tx-hash> --tools-only   # tools only, no model, free
node src/cli.ts <tx-hash>                # full agent; needs ANTHROPIC_API_KEY in .env
```

`.env` takes this project's own Anthropic key (see `.env.example`). `ETHERSCAN_API_KEY` is optional; Sourcify is tried first.

`npm run record` re-records the test fixtures from live endpoints. Tests never touch the network.

## Layout

- `src/tools/`: `get_transaction`, `get_decoded_logs`, `get_balance_changes`
- `src/decode/`: calldata, revert, log decoding and decimal scaling
- `src/balances/net.ts`: per-address, per-asset netting
- `src/chain/`: HTTP with record/replay, RPC, ABIs, 4byte, prices, token metadata
- `src/agent/`: loop, prompt, `submit_report` schema, model interface. `anthropic.ts` is the Opus baseline; a fine-tuned open model plugs in through `model.ts`.

## Status

M0. Native ETH moved inside contract calls needs a call trace (M1), so balance changes flag it instead of guessing.
