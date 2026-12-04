import type { PartyKind } from '../lib/parties.ts';

const PATHS: Record<PartyKind, string> = {
  victim: 'M12 3l7 3v5c0 5-3.5 8-7 10-3.5-2-7-5-7-10V6z M9.5 9.5l5 5 M14.5 9.5l-5 5',
  attacker: 'M12 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M5 20c0-3.5 3-6 7-6s7 2.5 7 6 M17 3l4 4 M21 3l-4 4',
  lender: 'M3 10l9-6 9 6 M5 10v8 M9 10v8 M15 10v8 M19 10v8 M3 20h18',
  bot: 'M6 8h12a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z M12 4v4 M9.5 13h.01 M14.5 13h.01 M9 16h6',
  pool: 'M4 8h14l-3-3 M20 16H6l3 3',
  builder: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z M12 12l8-4.5 M12 12v9 M12 12L4 7.5',
  burn: 'M12 3c3 4 5 6 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-5 0 2 1 3 2 3 0-3-1-5 1-8z',
  wallet: 'M5 6h13a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2z M16 12.5h4 M3 9h15',
};

export function PartyIcon({ kind }: { kind: PartyKind }) {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[kind]} />
    </svg>
  );
}
