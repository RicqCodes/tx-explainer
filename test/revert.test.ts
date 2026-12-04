import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodeRevert } from '../src/decode/revert.ts';

const noLookup = async () => [];

test('decodes Error(string)', async () => {
  const data = '0x08c379a00000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000a5472616e736665723a2000000000000000000000000000000000000000000000';
  const r = await decodeRevert(data, null, noLookup);
  assert.equal(r?.name, 'Error');
  assert.deepEqual(r?.args, { reason: 'Transfer: ' });
  assert.equal(r?.source, 'standard');
});

test('decodes Panic(uint256) with a readable code', async () => {
  const data = '0x4e487b710000000000000000000000000000000000000000000000000000000000000011';
  const r = await decodeRevert(data, null, noLookup);
  assert.equal(r?.name, 'Panic');
  assert.equal(r?.args?.code, '0x11 arithmetic overflow or underflow');
});

test('custom error from 4byte is marked guessed', async () => {
  const lookup = async (sel: string) => (sel === '0x39d35496' ? ['V3TooLittleReceived()'] : []);
  const r = await decodeRevert('0x39d35496', null, lookup);
  assert.equal(r?.name, 'V3TooLittleReceived');
  assert.equal(r?.source, '4byte_guess');
});

test('custom error from a verified abi wins over 4byte', async () => {
  const abi = [{ type: 'error', name: 'V3TooLittleReceived', inputs: [] }] as const;
  const r = await decodeRevert('0x39d35496', abi, async () => ['somethingElse()']);
  assert.equal(r?.source, 'verified_abi');
});

test('empty revert data gives null', async () => {
  assert.equal(await decodeRevert('0x', null, noLookup), null);
});
