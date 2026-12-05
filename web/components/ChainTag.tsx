import { CHAINS, type ChainName } from '../../src/chain/config.ts';

export function ChainTag({ chain }: { chain: ChainName }) {
  return <span className={`chain-tag chain-${chain}`}>{CHAINS[chain].name}</span>;
}
