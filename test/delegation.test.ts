import { test } from 'node:test';
import assert from 'node:assert/strict';
import { delegationTarget } from '../src/chain/delegation.ts';

test('an EIP-7702 delegation marker gives the contract the wallet runs', () => {
  assert.equal(delegationTarget('0xef010063c0c19a282a1b52b07dd5a65b58948a07dae32b'), '0x63c0c19a282a1b52b07dd5a65b58948a07dae32b');
  assert.equal(delegationTarget('0xEF010063C0C19A282A1B52B07DD5A65B58948A07DAE32B'), '0x63c0c19a282a1b52b07dd5a65b58948a07dae32b');
});

test('ordinary code, empty code and near misses are not delegations', () => {
  assert.equal(delegationTarget('0x'), null);
  assert.equal(delegationTarget('0x6080604052'), null);
  assert.equal(delegationTarget('0xef010063c0c19a282a1b52b07dd5a65b58948a07dae3'), null);
  assert.equal(delegationTarget('0xef010063c0c19a282a1b52b07dd5a65b58948a07dae32b00'), null);
});
