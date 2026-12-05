import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findReplay } from '../web/lib/lookup.ts';

const EULER = '0xc310a0affe2169d1f6feec1c63dbc7f7c62a887fa48795d327d4d2da2d6b111d';
const INDEX = [{ name: 'exploit', hash: EULER }];

test('a recorded hash opens its replay, whatever the case or spacing', () => {
  assert.deepEqual(findReplay(`  0x${EULER.slice(2).toUpperCase()} `, INDEX), { kind: 'found', name: 'exploit' });
});

test('an etherscan link works too', () => {
  assert.deepEqual(findReplay(`https://etherscan.io/tx/${EULER}`, INDEX), { kind: 'found', name: 'exploit' });
});

test('anything that is not a transaction hash is rejected', () => {
  assert.deepEqual(findReplay('', INDEX), { kind: 'empty' });
  assert.deepEqual(findReplay('0x1234', INDEX), { kind: 'invalid' });
  assert.deepEqual(findReplay('hello', INDEX), { kind: 'invalid' });
});

test('a valid hash that was never recorded is reported as unknown', () => {
  assert.deepEqual(findReplay(`0x${'a'.repeat(64)}`, INDEX), { kind: 'unknown' });
});
