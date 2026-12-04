import type { Rpc } from './rpc.ts';

const EIP1967_IMPL_SLOT = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const EIP1167 = /^0x363d3d373d3d3d363d73([0-9a-f]{40})5af43d82803e903d91602b57fd5bf3$/;

export type ProxyInfo = { kind: 'eip1967' | 'eip1167'; implementation: string } | null;

// Read at latest: an implementation can change after the tx, so callers must say so.
export function detectProxy(code: string, implSlotValue: string): ProxyInfo {
  const minimal = EIP1167.exec(code.toLowerCase());
  if (minimal) return { kind: 'eip1167', implementation: `0x${minimal[1]}` };
  const slot = BigInt(implSlotValue || '0x0');
  if (slot !== 0n) return { kind: 'eip1967', implementation: `0x${slot.toString(16).padStart(40, '0').slice(-40)}` };
  return null;
}

export async function readProxy(rpc: Rpc, address: string, code: string): Promise<ProxyInfo> {
  const slot = await rpc<string>('eth_getStorageAt', [address, EIP1967_IMPL_SLOT, 'latest']).catch(() => '0x0');
  return detectProxy(code, slot);
}
