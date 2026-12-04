export type PartyKind = 'builder' | 'attacker' | 'victim' | 'lender' | 'bot' | 'pool' | 'burn' | 'wallet';

// First match wins; builder comes first because "fee recipient" would otherwise read as a lender.
const RULES: [PartyKind, RegExp][] = [
  ['builder', /builder|validator|fee recipient/],
  ['attacker', /attacker|exploiter|hacker|thief/],
  ['victim', /victim|drained|exploited/],
  // People acting for themselves; checked before lender so "the borrower whose loan…" is not a bank.
  ['wallet', /borrower|trader|sender|user/],
  ['lender', /lend|loan|aave|flash/],
  ['bot', /bot|liquidator|searcher|mev/],
  ['pool', /pool|pair|exchange|amm|uniswap|curve|router|swap/],
  ['burn', /minted|burned|created or destroyed|zero address/],
];

export function partyKind(role: string | null, label: string | null): PartyKind {
  const text = `${role ?? ''} ${label ?? ''}`.toLowerCase();
  return RULES.find(([, re]) => re.test(text))?.[0] ?? 'wallet';
}

// "Euler Finance, the victim lending platform" -> title "Euler Finance", subtitle "the victim lending platform".
export function splitRole(name: string): { short: string; rest: string | null } {
  const i = name.indexOf(', ');
  const short = (i > 0 ? name.slice(0, i) : name).trim();
  const rest = i > 0 ? name.slice(i + 2).trim() : null;
  return { short: short.charAt(0).toUpperCase() + short.slice(1), rest: rest || null };
}
