# Tx Explainer

Give it a transaction hash from Ethereum, BNB Chain, Base, Arbitrum, Optimism or Polygon. An agent investigates it with read-only tools and explains in plain English what happened: who gained, who lost, and how much. Every amount in its answer is checked against the tool outputs before it is shown.

The web page replays recorded agent runs step by step: the tool it called, why, what came back, then the answer. 25 real transactions, from a plain ETH transfer to the Euler, Bybit and October 2026 Binance hacks, with one hack on each of the other chains.

Live: https://tx-explainer-alpha.vercel.app

Read-only: no private keys, no signing, no sending. Tools read public RPC, Sourcify, 4byte and DefiLlama.

## How it works

1. A hand-written tool loop (`src/agent/loop.ts`) runs Claude Opus with six read-only tools and a strict `submit_report` schema.
2. Code does all decoding, decimal scaling and netting; the model never sees a raw `uint256`.
3. An evidence check rejects any reported movement that doesn't match a `get_balance_changes` row or the gas fee. Labels and USD values come from tools, not the model.
4. Each run is saved as a JSON event log. The web page replays those logs at their original pace, so the public demo costs nothing to run.

| Tool | Returns |
|---|---|
| `get_transaction` | Sender, receiver, value, status, decoded method and revert reason |
| `get_decoded_logs` | Decoded events with scaled amounts |
| `get_call_trace` | Collapsed call tree: labels, functions, ETH moved, reverts |
| `get_balance_changes` | Net change per address per asset, USD at block time |
| `get_contract_info` | Name, verified or not, proxy and implementation, functions, source on request |
| `lookup_selector` | Candidate signatures for a 4-byte selector or event topic, verified first |

## Results

Eval of 25 transactions across six chains (`eval/cases.ts`), each with facts that must appear and claims that must not:

- Hard facts (category, key amounts within 1%, key addresses): 24/25. Truebit misses the word "overflow": its victim code is unverified, and the answer says the exact bug is unknown.
- Narrative, graded by a second model against a rubric: 14/14 on the original set.
- Runs cost $0.03 to $0.23 each.

With prompt caching a simple swap costs about $0.06 and a revert about $0.03.

## Run

Node 22.18+ (runs `.ts` directly).

```
npm install
npm test                                  # offline, recorded fixtures
npm run dev                               # replay page on localhost:3000
npm run e2e                               # Playwright end-to-end tests, desktop and mobile
node src/cli.ts <tx-hash> --tools-only    # tools only, no model, free
node src/cli.ts <tx-hash>                 # full agent; needs ANTHROPIC_API_KEY in .env
```

`.env` takes this project's own Anthropic key (see `.env.example`). `ETHERSCAN_API_KEY` is optional; Sourcify is tried first.

- `npm run eval` runs the agent on every case and saves the runs to `eval/runs/` (paid).
- `npm run eval:narrative` grades the latest saved runs (paid).
- `npm run replays` copies the latest runs into `web/replays/` for the page.
- `npm run record` re-records the test fixtures from live endpoints.

## Layout

- `src/agent/`: loop, prompt, report schema, evidence check, model interface. `anthropic.ts` is the Opus baseline; another model plugs in through `model.ts`.
- `src/tools/`: the six tools.
- `src/decode/`, `src/balances/`, `src/trace/`: calldata, logs, reverts, netting, call trees.
- `src/chain/`: HTTP with record and replay, RPC with fallback, ABIs, proxies, prices, token metadata.
- `eval/`: cases, hard-fact grader, narrative grader.
- `app/`, `web/`: the Next.js replay page.

## Limits

- Free public RPC endpoints rate-limit. BNB Chain and Arbitrum have no free traces for older transactions, so native coins moved inside contract calls are flagged, not counted. That is why the 2022 BNB Bridge hack is not included.
- The page shows recorded runs only. Live mode would need a keyed trace RPC (the public one rate-limits), per-IP limits and a daily spend cap.
- Balance changes cover ETH and ERC-20. Rebasing and fee-on-transfer tokens are flagged, not modelled.
- No storage-diff tool. Changes that move no funds, like Bybit's implementation swap, are found from the call trace and contract info only.

Original scope and research: [SCOPE.md](SCOPE.md).

MIT licensed. See [LICENSE](LICENSE).
