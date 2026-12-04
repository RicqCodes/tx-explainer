import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pad, parseAbi, toEventSelector } from 'viem';
import { decodeLog } from '../src/decode/logs.ts';
import { cleanText } from '../src/decode/format.ts';
import { requestKey } from '../src/chain/http.ts';
import { movementsFromLogs } from '../src/tools/get-balance-changes.ts';
import { netMovements, NATIVE } from '../src/balances/net.ts';
import { CHAINS } from '../src/chain/config.ts';
import type { ToolContext } from '../src/tools/context.ts';
import type { Hex, RpcLog } from '../src/chain/types.ts';

const DAI = '0x6b175474e89094c44da98b954eedeac495271d0f';
const WETH = CHAINS.ethereum.wrappedNative;
const USER = '0x00000000000000000000000000000000000000aa';
const word = (n: bigint) => pad(`0x${n.toString(16)}`) as Hex;
const topic = (a: string) => pad(a as Hex) as Hex;

function stubCtx(abi: readonly unknown[]): ToolContext {
  const unused = async () => {
    throw new Error('not used in this test');
  };
  return {
    chain: 'ethereum',
    config: CHAINS.ethereum,
    fetcher: unused,
    rpc: unused,
    traceRpc: unused,
    abiOf: async () => ({ abi: abi as never, name: 'Dai', source: 'sourcify' }),
    implementationAbiOf: async () => null,
    tokenOf: async (address) => ({ address, symbol: 'DAI', decimals: 18 }),
    lookup: async () => [],
  };
}

test('Transfer whose verified ABI names the amount wad is still scaled', async () => {
  const abi = parseAbi(['event Transfer(address indexed src, address indexed dst, uint256 wad)']);
  const log: RpcLog = { address: DAI, topics: [toEventSelector(abi[0]), topic(USER), topic(DAI)], data: word(15n * 10n ** 17n), logIndex: '0x1' };
  const d = await decodeLog(stubCtx(abi), log);
  assert.deepEqual(d.args?.wad, { amount: '1.5', symbol: 'DAI', token_address: DAI });
});

test('direct WETH.deposit with tx value does not count the ETH twice', () => {
  const deposit: RpcLog = { address: WETH, topics: [toEventSelector('event Deposit(address indexed dst, uint256 wad)'), topic(USER)], data: word(3n), logIndex: '0x0' };
  const { movements } = movementsFromLogs([deposit], WETH, { depositViaTxValue: true });
  const deltas = netMovements([...movements, { asset: NATIVE, from: USER, to: WETH, amount: 3n }]);
  const userEth = deltas.find((d) => d.address === USER && d.asset === NATIVE);
  assert.equal(userEth?.delta, -3n);
});

test('fixture keys never carry api keys', () => {
  const key = requestKey({ url: 'https://x.io/api?chainid=1&apikey=SECRET1&foo=1&token=SECRET2' });
  assert.doesNotMatch(key, /SECRET/);
});

test('chain text is stripped of control characters and capped', () => {
  assert.equal(cleanText('Evil\u001b[31mName'), 'Evil?[31mName');
  assert.equal(cleanText('x'.repeat(100)).length, 65);
});
