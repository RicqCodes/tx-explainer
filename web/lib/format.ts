export function shortHex(value: string, head = 6, tail = 4): string {
  return value.length > head + tail + 1 ? `${value.slice(0, head)}…${value.slice(-tail)}` : value;
}

export function hashGroups(hash: string): string[] {
  return hash.replace(/^0x/, '').match(/.{1,4}/g) ?? [];
}

const DATE = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function recordedOn(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : DATE.format(d);
}

// Amounts arrive as exact decimal strings; group the integer part and trim long tails for display only.
export function displayAmount(amount: string, maxDecimals = 6): string {
  const m = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(amount.trim());
  if (!m) return amount;
  const [, sign, int, frac = ''] = m;
  const grouped = int!.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const cut = frac.slice(0, maxDecimals).replace(/0+$/, '');
  const trimmed = frac.length > maxDecimals && cut !== frac ? '…' : '';
  return `${sign === '-' ? '−' : '+'}${grouped}${cut ? `.${cut}` : ''}${trimmed}`;
}

const COMPACT_FROM = 100_000;
const USD_COMPACT = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
const USD_EXACT = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export function displayUsd(v: number | null): string {
  if (v === null) return 'n/a';
  const abs = Math.abs(v);
  const body = abs >= COMPACT_FROM ? USD_COMPACT.format(abs) : USD_EXACT.format(abs);
  return `${v < 0 ? '−' : ''}$${body}`;
}

const AMOUNT_COMPACT = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });

// For diagrams only; tables keep the exact digits.
export function compactAmount(amount: string): string {
  const abs = amount.trim().replace(/^[-+]/, '');
  const n = Number(abs);
  if (!Number.isFinite(n)) return abs;
  if (n >= 100_000) return AMOUNT_COMPACT.format(n);
  // Dust like gas fees: two significant digits instead of a run of zeros.
  if (n > 0 && n < 0.001) return n.toFixed(1 - Math.floor(Math.log10(n)));
  return displayAmount(abs, 4).replace(/^\+/, '');
}
