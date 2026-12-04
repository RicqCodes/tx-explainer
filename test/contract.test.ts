import { test } from 'node:test';
import assert from 'node:assert/strict';
import { detectProxy } from '../src/chain/proxy.ts';
import { extractFunction } from '../src/decode/source.ts';

const IMPL = '00000000000000000000000000000000000000ee';

test('detects an EIP-1967 proxy from the implementation slot', () => {
  assert.deepEqual(detectProxy('0x6080', `0x000000000000000000000000${IMPL}`), { kind: 'eip1967', implementation: `0x${IMPL}` });
  assert.equal(detectProxy('0x6080', '0x0'), null);
});

test('detects an EIP-1167 minimal proxy from its bytecode', () => {
  const code = `0x363d3d373d3d3d363d73${IMPL}5af43d82803e903d91602b57fd5bf3`;
  assert.deepEqual(detectProxy(code, '0x0'), { kind: 'eip1167', implementation: `0x${IMPL}` });
});

test('extracts one function body by brace matching', () => {
  const src = { 'A.sol': 'contract A {\n function a() public { if (x) { y(); } }\n function donateToReserves(uint i) external { z(i); }\n}' };
  assert.deepEqual(extractFunction(src, 'donateToReserves'), { file: 'A.sol', code: 'function donateToReserves(uint i) external { z(i); }' });
  assert.equal(extractFunction(src, 'missing'), null);
});

test('interface declarations without a body come back whole', () => {
  assert.equal(extractFunction({ 'I.sol': 'interface I { function f(uint) external; }' }, 'f')?.code, 'function f(uint) external;');
});

test('a function body wins over an interface declaration of the same name', () => {
  const src = { 'IVault.sol': 'interface IVault { function donate(uint a) external; }', 'Vault.sol': 'contract Vault { function donate(uint a) external { x += a; } }' };
  assert.deepEqual(extractFunction(src, 'donate'), { file: 'Vault.sol', code: 'function donate(uint a) external { x += a; }' });
});
