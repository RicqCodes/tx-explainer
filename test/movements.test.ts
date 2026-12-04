import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toEventSelector, pad } from 'viem';
import { movementsFromLogs } from '../src/tools/get-balance-changes.ts';
import { netMovements, NATIVE } from '../src/balances/net.ts';
import type { Hex, RpcLog } from '../src/chain/types.ts';

const WETH = '0xc02aaa39b223fe8d0a0e5c4f27ead9083c756cc2';
const USER = '0x00000000000000000000000000000000000000aa';
const ROUTER = '0x00000000000000000000000000000000000000bb';
const word = (n: bigint) => pad(`0x${n.toString(16)}`) as Hex;
const topic = (a: string) => pad(a as Hex) as Hex;
const log = (address: string, topics: Hex[], data: Hex): RpcLog => ({ address: address as Hex, topics, data, logIndex: '0x0' });

test('WETH deposit counts as ETH in, WETH out to the depositor', () => {
  const deposit = log(WETH, [toEventSelector('event Deposit(address indexed dst, uint256 wad)'), topic(ROUTER)], word(5n));
  const { movements } = movementsFromLogs([deposit], WETH);
  assert.deepEqual(netMovements(movements), [
    { address: '0x0000000000000000000000000000000000000000', asset: WETH, delta: -5n },
    { address: ROUTER, asset: WETH, delta: 5n },
    { address: ROUTER, asset: NATIVE, delta: -5n },
    { address: WETH, asset: NATIVE, delta: 5n },
  ]);
});

test('WETH withdrawal is flagged because the onward ETH needs a trace', () => {
  const w = log(WETH, [toEventSelector('event Withdrawal(address indexed src, uint256 wad)'), topic(ROUTER)], word(7n));
  const { movements, flags } = movementsFromLogs([w], WETH);
  assert.equal(movements.length, 2);
  assert.match(flags[0]!, /call trace/);
});

test('ERC-721 transfers are flagged, not counted', () => {
  const t = toEventSelector('event Transfer(address indexed from, address indexed to, uint256 value)');
  const nft = log('0x00000000000000000000000000000000000000cc', [t, topic(USER), topic(ROUTER), word(1n)], '0x');
  const { movements, flags } = movementsFromLogs([nft], WETH);
  assert.deepEqual(movements, []);
  assert.match(flags[0]!, /NFT/);
});
