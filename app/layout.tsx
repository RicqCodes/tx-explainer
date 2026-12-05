import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Instrument_Sans, Martian_Mono, Unbounded } from 'next/font/google';
import { SiteHeader } from '../web/components/SiteHeader.tsx';
import { REPO_URL } from '../web/lib/site.ts';
import './globals.css';

const prose = Instrument_Sans({ subsets: ['latin'], variable: '--font-prose', display: 'swap' });
const display = Unbounded({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const data = Martian_Mono({ subsets: ['latin'], variable: '--font-data', display: 'swap' });

export const metadata: Metadata = {
  title: 'Tx Explainer',
  description: 'An agent that investigates a blockchain transaction with read-only tools and explains what happened in plain English. Ethereum, BNB Chain, Base, Arbitrum, Optimism and Polygon.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${prose.variable} ${data.variable} ${display.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <SiteHeader />
        <main id="main">{children}</main>
        <footer className="site">
          <p>Read-only: no keys, no signing, no sending. Chain data from public RPC endpoints, contract ABIs from Sourcify, prices from DefiLlama.</p>
          <a href={REPO_URL} rel="noopener noreferrer" target="_blank">Source on GitHub</a>
        </footer>
      </body>
    </html>
  );
}
