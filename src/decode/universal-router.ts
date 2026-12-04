const COMMANDS: Record<number, string> = {
  0x00: 'V3_SWAP_EXACT_IN', 0x01: 'V3_SWAP_EXACT_OUT', 0x02: 'PERMIT2_TRANSFER_FROM', 0x03: 'PERMIT2_PERMIT_BATCH',
  0x04: 'SWEEP', 0x05: 'TRANSFER', 0x06: 'PAY_PORTION', 0x08: 'V2_SWAP_EXACT_IN', 0x09: 'V2_SWAP_EXACT_OUT',
  0x0a: 'PERMIT2_PERMIT', 0x0b: 'WRAP_ETH', 0x0c: 'UNWRAP_WETH', 0x0d: 'PERMIT2_TRANSFER_FROM_BATCH',
  0x0e: 'BALANCE_CHECK_ERC20', 0x10: 'V4_SWAP', 0x11: 'V3_POSITION_MANAGER_PERMIT', 0x12: 'V3_POSITION_MANAGER_CALL',
  0x13: 'V4_INITIALIZE_POOL', 0x14: 'V4_POSITION_MANAGER_CALL', 0x21: 'EXECUTE_SUB_PLAN',
};
const COMMAND_TYPE_MASK = 0x1f;
const ALLOW_REVERT_FLAG = 0x80;

// Universal Router packs its plan into one bytes arg; one byte per step.
export function decodeRouterCommands(commands: string): string[] {
  const bytes = commands.replace(/^0x/, '').match(/../g) ?? [];
  return bytes.map((b) => {
    const n = parseInt(b, 16);
    const name = COMMANDS[n & COMMAND_TYPE_MASK] ?? `UNKNOWN_0x${(n & COMMAND_TYPE_MASK).toString(16)}`;
    return n & ALLOW_REVERT_FLAG ? `${name} (may fail)` : name;
  });
}
