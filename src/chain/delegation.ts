// EIP-7702: a wallet (EOA) can point its code at a contract. Its code is then exactly
// 0xef0100 followed by that contract's address, and calls to the wallet run that contract.
const DESIGNATOR = /^0xef0100([0-9a-f]{40})$/;

export function delegationTarget(code: string): string | null {
  const m = DESIGNATOR.exec(code.toLowerCase());
  return m ? `0x${m[1]}` : null;
}
