'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { findReplay, type ReplayIndexEntry } from '../lib/lookup.ts';

type Example = { name: string; label: string };
type Props = { index: ReplayIndexEntry[]; examples: Example[] };

const MESSAGES = {
  empty: 'Paste a transaction hash first.',
  invalid: 'That is not a transaction hash. It starts with 0x and has 64 letters and numbers after it.',
  unknown: 'Live runs are switched off, so only recorded transactions open for now. Try one of these.',
} as const;

// Live runs are off, so the box opens a recorded replay when the hash matches one.
export function HashAsk({ index, examples }: Props) {
  const router = useRouter();
  const [value, setValue] = useState('');
  const [message, setMessage] = useState<string | null>(null);

  const onSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const hit = findReplay(value, index);
    if (hit.kind === 'found') {
      setMessage(null);
      router.push(`/replay/${hit.name}`);
      return;
    }
    setMessage(MESSAGES[hit.kind]);
  };

  return (
    <div className="ask-wrap">
      <form className="ask" onSubmit={onSubmit} noValidate>
        <label htmlFor="hash" className="visually-hidden">Transaction hash or block explorer link</label>
        <span className="ask-prompt" aria-hidden="true">tx</span>
        <input
          id="hash"
          name="hash"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste a transaction hash, 0x…"
          spellCheck={false}
          autoComplete="off"
          aria-describedby="ask-msg"
        />
        <button type="submit">Explain</button>
      </form>
      <p id="ask-msg" className={`ask-msg${message ? ' is-shown' : ''}`} aria-live="polite">{message ?? ''}</p>
      <div className="try">
        <span>Try</span>
        {examples.map((x) => (
          <Link key={x.name} href={`/replay/${x.name}`} className="try-chip">{x.label}</Link>
        ))}
      </div>
    </div>
  );
}
