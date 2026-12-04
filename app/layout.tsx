import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Atkinson_Hyperlegible_Next, Martian_Mono, Schibsted_Grotesk } from 'next/font/google';
import './globals.css';

const prose = Atkinson_Hyperlegible_Next({ subsets: ['latin'], variable: '--font-prose', display: 'swap', adjustFontFallback: false });
const display = Schibsted_Grotesk({ subsets: ['latin'], variable: '--font-display', display: 'swap' });
const data = Martian_Mono({ subsets: ['latin'], variable: '--font-data', display: 'swap' });

export const metadata: Metadata = {
  title: 'Tx Explainer',
  description: 'An agent that investigates an Ethereum transaction with read-only tools and explains what happened in plain English.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${prose.variable} ${data.variable} ${display.variable}`}>
      <body>
        <a className="skip" href="#main">Skip to content</a>
        <header className="site">
          <a href="/" className="wordmark">Tx Explainer</a>
        </header>
        <main id="main">{children}</main>
        <footer className="site">
          <p>Read-only: no keys, no signing, no sending. Chain data from public RPC endpoints, contract ABIs from Sourcify, prices from DefiLlama.</p>
        </footer>
      </body>
    </html>
  );
}
