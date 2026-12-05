# Tx Explainer: scope

An agent that takes a transaction hash, investigates it with read-only tools, and explains in plain English what happened. Portfolio proof for "I build agents". Scope only, no code yet. Researched 2026-12-03.

Hard rule: read-only. No keys, no signing, no sending. Tools read chain data and public APIs only.

## 1. Demo experience

A hash input, a chain picker, and four example cards. On run, a live timeline: each step shows the tool, its args, a one-line result ("12 logs, 3 tokens, 2 contracts verified") and the agent's short reason for the next call; raw output behind a toggle. Then the report: a summary paragraph, a category (swap / liquidation / exploit / failed / transfer / other), a "who moved what" table (address, label, token, amount, USD at block time), anything suspicious, and a confidence note. Each claim links to the step that backs it.

Curated examples (all checked on-chain 2026-12-03 via public RPC; status and block confirmed):

| Case | Hash | Block | Notes |
|---|---|---|---|
| Uniswap swap | `0x09284f4b7da3d455cae066363dbc60bccffe3853f6c1273e9a2036ed9611c9d3` | 26552666 | Universal Router, TRIA to USDT via a V3 pool (sold 106,358 TRIA for 282.77 USDT), Permit2 approval. 4 logs. |
| Aave V3 liquidation | `0xb4dd9d5d6dbd74effa3cfe340d031d2d32284483efc72ba151ff58eb74bf0b6a` | 26551727 | One `LiquidationCall`: WBTC collateral, WETH debt, via a liquidator contract. |
| Exploit | `0xc310a0affe2169d1f6feec1c63dbc7f7c62a887fa48795d327d4d2da2d6b111d` | 16817996 | Euler Finance, Mar 2023. Flash loan, `donateToReserves`, self-liquidation. 56 logs. |
| Reverted | `0x41b603458147ae9041478e0a77a392bdf94b251811b5bcf6d4b3dab94928c66a` | 26552530 | Universal Router. Revert data `0x39d35496` decodes to `V3TooLittleReceived()` (slippage). |

Replays: every run is recorded as a JSON event log. Example cards replay it with original pacing, labelled "replay, recorded <date>", at $0. Txs are immutable, so live runs are cached by `chain:hash` too; only a never-seen hash costs money.

## 2. Chains and data sources

Start with Ethereum mainnet. Berachain is a candidate second chain: every source needed works there (verified below). Cost of adding it is mostly labels and examples.

| Need | Source | Works with no account? | Verified 2026-12-03 |
|---|---|---|---|
| Tx, receipt, logs, block | publicnode (`ethereum-rpc.publicnode.com`, `berachain-rpc.publicnode.com`) | Yes | Receipts for 2022-2025 txs work. `eth_getLogs` over a wide range refused ("Archive requests require a personal token"). No `debug_*`. |
| Call traces | dRPC public endpoint (`eth.drpc.org`, `berachain.drpc.org`) | Yes, rate-limited | Both `debug_traceTransaction` (callTracer) and `trace_transaction` worked on Ethereum and Berachain. Hit HTTP 429 after a few quick calls. `eth_getLogs` capped at 100 blocks on free. |
| Call traces (other) | Alchemy free plan | Account needed | 30M CU/month, 300 CU/s, archive included, but Debug and Trace APIs are not on Free. `rpc.berachain.com` also refuses debug/trace. Cloudflare and publicnode (Ethereum): no traces. |
| ABIs, verified source | Etherscan API V2 | Free key needed | 3 calls/s, 100k/day, no overage. Ethereum (1) and Berachain (80094) are on the free tier; Base, BNB, OP are paid-only. |
| ABIs, verified source | Sourcify v2 (`sourcify.dev/server/v2/contract/...`) | Yes | Returned the USDC/WETH pool ABI. Smaller coverage than Etherscan. Berachain coverage not checked. |
| Unknown selectors | `api.4byte.sourcify.dev` (Sourcify took over the openchain API, same format) | Yes | Decoded `0x3593564c`, `0x39d35496`, `0x8b063d73`. Has collisions; prefer entries with `hasVerifiedContract: true`. |
| Historical prices | DefiLlama `coins.llama.fi/prices/historical/{ts}/{coins}` | Yes | WETH and DAI at the Euler block time; WBERA on Berachain. Returns decimals too. |
| Token metadata | RPC `symbol()` / `decimals()`, then DefiLlama | Yes | |

Everything works with no paid account. For live mode, get a keyed trace RPC anyway: the public dRPC endpoint 429s under real traffic. Check dRPC or Chainstack keyed free tiers first (limits not verified); paid fallback is Alchemy or QuickNode.

## 3. Agent tools

Seven tools. All are strict JSON schema, all take `chain` plus their args, all return compact, pre-decoded JSON.

| Tool | Input | Output | Source |
|---|---|---|---|
| `get_transaction` | hash | from, to (labelled), value, status, gas, block, timestamp, decoded method, decoded revert reason | RPC + ABI + 4byte |
| `get_decoded_logs` | hash, optional address/event filter, cursor | decoded events with amounts already scaled by decimals | RPC + ABI |
| `get_call_trace` | hash, max_depth, focus address, cursor | collapsed call tree: contract label, function name, value, revert flag; staticcalls hidden by default | trace RPC + ABI + 4byte |
| `get_balance_changes` | hash | net delta per address per asset (ETH and ERC-20), USD at block time | logs + trace + DefiLlama |
| `get_contract_info` | address | name, verified?, proxy and implementation, known label, list of functions; source of one function on request | Etherscan V2, Sourcify, local label file |
| `get_token_info` | address, block | symbol, decimals, price at block | RPC + DefiLlama |
| `lookup_selector` | 4-byte selector or 32-byte topic | candidate signatures, verified-first | Sourcify 4byte |

Hardest to build well:

- `get_balance_changes`: Transfer logs, WETH Deposit/Withdrawal and native ETH inside the trace, netted per address. Breaks on fee-on-transfer, rebasing (stETH), ERC-777, NFTs. v1: ETH and ERC-20 only, flag the rest.
- `get_call_trace`: exploit traces run to thousands of frames, proxies need the implementation ABI, unverified contracts give bare selectors.

Keeping outputs small: cap each result at ~3k tokens with a cursor; code does all decimal scaling and hex decoding (the model never sees raw `uint256`); collapse repeats ("`transfer` x14 on USDC"), hide staticcalls, label known addresses; cache results by `(chain, tool, args)`.

## 4. Architecture and model

Decision 2026-12-04: agent first, train later. The loop talks to a model interface, not to Anthropic directly. Opus is the baseline. After M1, fine-tune an open-weight model (LoRA, 7B-32B) and score it against Opus on the same eval. Check Anthropic's usage terms before training on Claude outputs; prefer training answers built from code-computed facts and hand-written answer keys.

Model: `claude-opus-5-5` ($4 in / $20 out per million tokens). Thinking is always on; omit `thinking` or send `{type: "adaptive"}`. Depth via `output_config: {effort}`; start at `medium`, test `low` on simple swaps. `tool_choice` stays `auto` (forced `any`/`tool` returns 400), tools use `strict: true`. The final answer comes through a `submit_report` tool with a strict schema; the prompt says to finish by calling it, and the loop treats a plain-text end as a fallback to parse. `claude-haiku-5-5` ($0.10 / $0.50) is optional for one sub-step: shrinking long verified source to a short summary before it reaches Opus. Skip it in v1.

Hosting the loop:

- (a) Messages API, loop in a Next.js route the owner hosts. Each tool call and result goes to the browser as an SSE event. Token counting, step caps and spend stops sit in the loop. Tools run in the route with RPC and Etherscan keys in server env.
- (b) Managed Agents (beta). Anthropic hosts the loop and a sandbox; tokens plus $0.08 per session-hour. Streaming still relays through the owner's server, custom tools still call back to it (or keys go into the sandbox), and the interesting engineering becomes Anthropic's.

Recommendation: (a), with a hand-written loop (~150 lines) rather than `client.beta.messages.toolRunner`, because it needs per-step hooks for streaming, recording, budgets and evidence checks. Zod for tool schemas either way.

Refusals: exploit explanations may trip the cyber classifier (`stop_reason: "refusal"`). Send beta header `server-side-fallback-2026-07-01` with `fallbacks: "default"`. If it still refuses, end the run cleanly, keep the timeline and the code-computed parts (balance table, decoded calls), and say "The model declined to write the narrative for this transaction." No reworded retries. The system prompt frames the job as forensics on public past transactions, no reproduction steps. Exploit examples are pre-recorded, so the public demo never depends on a live exploit run. Track refusals in the eval.

## 5. Cost and abuse control

Estimate (assumptions: ~5k tokens of system prompt and tools, context grows each turn, prompt caching not counted):

| Case | Turns | Input tokens | Output tokens incl. thinking | Cost |
|---|---|---|---|---|
| Simple swap or revert | 5-7 | ~80k | ~6k | ~$0.44 |
| Liquidation | 8-10 | ~150k | ~10k | ~$0.80 |
| Exploit | 15-20 | ~450k | ~25k | ~$2.30 |

Prompt caching on the system prompt, tools and earlier turns should cut input cost a lot; measure it in M1 rather than guess.

Limits:

- Examples and seen hashes: replay, $0.
- Live: 3 runs per IP per day, one at a time.
- Daily spend cap (suggest $5), summed from `usage` on every response; when hit, live mode is off until midnight UTC and the page says so.
- Per run: 15 tool calls, 300k input tokens, 4 minutes.
- Validate first: 32-byte hex hash, whitelisted chain, tx exists, before any model call.
- Workspace spend limit in the Anthropic console as a backstop.
- Its own Anthropic API key and workspace. Never a key from another product.

## 6. Quality

Eval set of ~15 txs, each with a "must say" list and a "must not say" list. Grading: a script checks hard facts (category, key amounts within 1%, key addresses); an LLM grader with a rubric checks the narrative; the owner hand-reviews any change in score. Run on every prompt or tool change.

Starting set (hashes checked on-chain; identities from public post-mortems, write the answer keys from those):

- The four demo txs above.
- `0xdbb45f571f9d82df6eaef7ebb2bc51147f8b941fc51de3b7eb0483bd68dfa08b`: three Aave liquidations in one tx (WETH collateral, USDT debt).
- `0x7e1977c47c26bb8bcdbb0cc9039f51145665b0b005ce3d50a8055cc3851b4439`: Universal Router revert, `V4TooLittleReceived`.
- `0x6c27f2678f1096f8bf3fe80e7ab512ee5513deb90c47c01a4eb1961fb4c8896e`: single swap sent by a bot contract, not a router.
- `0xa5fe9d044e4f3e5aa5bc4c0709333cd2190cba0f4e7f16bcf73f49f83e4a5460`: Nomad bridge, Aug 2022.
- `0xa84aa065ce61dbb1eb50ab6ae67fc31a9da50dd2c74eefd561661bfce2f1620c`: Curve pETH/ETH (Vyper reentrancy), Jul 2023.
- `0xcd314668aaa9bbfebaf1a0bd2b6553d01dd58899c508d4729fa7311dc5d33ad7`: Beanstalk governance attack, Apr 2022 (contract creation tx).
- `0x46deef0f52e3a983b67abf4714448a41dd7ffd6d32d32da69d62081c68ad7882`: Bybit, Feb 2025. A Safe tx that swaps the wallet implementation; no funds move in this tx.
- Added 2026-12-04 (found by scanning recent blocks): plain ETH transfer `0x9c4952511a013c9c2d47f1f1e1b7f450dde4b0c10a79be0cab64b4a142094a92`, Uniswap V2 multi-hop CREAM to WETH to USDT `0xe6937b18df057b2f68aa4d153408a47f82515109db972a03e154a105a1482dcf`, Seaport NFT purchase `0xf302881b0b83a590cf8bfee8c3e2940a6a59ef3faf3cc1a9afec3669b9710c01`.
- Added 2026-12-05 (recent hacks, from post-mortems by rekt.news, BlockSec and others): UwU Lend oracle manipulation, Jun 2024 `0x242a0fb4fde9de0dc2fd42e8db743cbc197ffa2bf6a036ba0bba303df296408b`; Penpie reentrancy, Sep 2024 `0x56e09abb35ff12271fdb38ff8a23e4d4a7396844426a94c4d3af2e8b7a0a2813`; Resupply exchange rate rounded to zero, Jun 2025 `0xffbbd492e0605a8bb6d490c3cd879e87ff60862b0684160d08fd5711e7a872d3`; Truebit integer overflow, Jan 2026 `0xcd4755645595094a8ab984d0db7e3b4aabde72a5c87c4f176a030629c47fb014`.
- Bybit drain, Feb 2025 `0xb61413c495fdad6114a7aa863a00b2e3c28945979a10885b12b30316ea9f072c`: `sweepETH` through the planted implementation, 401,347 ETH out of the cold wallet.
- Still to add: 2 Berachain txs, once Berachain support lands (open question 1).
- Answer keys live in `eval/cases.ts`.

Ways it could be confidently wrong, and guards:

| Failure | Guard |
|---|---|
| Wrong decimals or amounts | Scaling in code; every amount in the report must match a tool output, checked server-side before display. |
| Multi-hop route read as several trades | Net in/out from `get_balance_changes` first, hops second. |
| Normal liquidation or MEV called an exploit | "Exploit" needs evidence (protocol loses funds, invariant broken); known liquidators and routers labelled; "unusual but probably normal" is an allowed answer. |
| Bybit-style tx called harmless (no funds moved) | Prompt checks for upgrades, owner and implementation changes, delegatecalls to new code. |
| Fake "USDC" at the wrong address | Labels only from a canonical address list. |
| 4byte collision picks the wrong function | Verified ABI first; 4byte hits marked "guessed". |
| Prompt injection via token names or source | Chain data is data; rendered as text, never HTML; long strings cut. No write tools, so worst case is a bad report. |

## 7. Plan

One experienced engineer. Rough days.

| Milestone | Days | Result |
|---|---|---|
| M0: CLI loop on Ethereum with `get_transaction`, `get_decoded_logs`, `get_balance_changes` | 2 | Explains the swap and the revert in a terminal |
| M1: trace, contract info, selector lookup, `submit_report`, eval harness | 3 | All 4 demo txs pass; eval baseline |
| M2: Next.js page, SSE timeline, recorder and replay; deploy with replays only | 2-3 | Demoable and costs $0. |
| M3: live mode with limits, spend cap, hash cache, refusal handling | 2 | Public live demo |
| M4: Berachain, labels, polish, write-up | 2 | Final |

Total about 11-12 days. Build M0 to M2 first: a replay-only page is a complete portfolio piece even if live mode slips.

Hosting: Vercel Hobby caps functions at 300 s (verified), enough for most runs but a long exploit run could hit it. A VPS has no time limit; behind Cloudflare, idle connections drop at about 100 s, so send SSE heartbeats.

## 8. Risks and open questions

Risks:

- The only keyless trace endpoint found is shared and rate-limited; live mode needs a keyed one.
- Exploit refusals could make the best example the least reliable live. Replays cover the demo.
- Balance changes on odd tokens. v1 scope plus honest flags.
- Abuse cost. Worst case is the daily cap.
- A confident wrong answer on a famous exploit hurts more than no demo. Ship only what passes the eval.

Open questions for the owner:

1. Berachain in v1 or later?
2. Daily spend cap: $5, or a different figure?
3. Live mode for anyone, or replays only plus live behind a simple gate?
4. VPS or Vercel? Answered 2026-12-04: Vercel for the replay-only demo; live mode can move later.
5. Open-source the repo? It helps the portfolio, but the prompts and eval become public.
6. Which trace provider to sign up for, if any?
7. Show the agent's reasoning lines in the timeline, or tool calls only? Answered 2026-12-04: show them.

## Not verified

- dRPC and Chainstack keyed free-tier limits.
- Sourcify coverage on Berachain.
- Prompt caching prices on `claude-opus-5-5`; cost table excludes caching.
- Exact identities and loss figures of the exploit txs beyond on-chain existence, block and sender.
- Token counts in the cost table are estimates, not measured.
