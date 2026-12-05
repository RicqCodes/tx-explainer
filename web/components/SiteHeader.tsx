import Link from 'next/link';
import { REPO_URL } from '../lib/site.ts';

function Mark() {
  return (
    <svg className="mark" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="9" fill="var(--panel-2)" stroke="var(--line)" />
      <rect x="7" y="8" width="11" height="4" rx="2" fill="var(--f-read)" />
      <rect x="7" y="14" width="18" height="4" rx="2" fill="var(--f-decode)" />
      <rect x="7" y="20" width="14" height="4" rx="2" fill="var(--f-money)" />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true" fill="currentColor">
      <path d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.33c-2.23.48-2.7-1.07-2.7-1.07-.36-.92-.89-1.17-.89-1.17-.73-.5.06-.49.06-.49.8.06 1.23.83 1.23.83.72 1.22 1.88.87 2.34.66.07-.52.28-.87.5-1.07-1.78-.2-3.65-.89-3.65-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.28.82 2.15 0 3.07-1.87 3.75-3.66 3.95.29.25.54.73.54 1.48v2.2c0 .21.15.46.55.38A8 8 0 0 0 8 0Z" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="site">
      <div className="site-inner">
        <Link href="/" className="brand">
          <Mark />
          <span className="wordmark">Tx Explainer</span>
        </Link>
        <nav aria-label="Main">
          <ul>
            <li><Link href="/#examples">Examples</Link></li>
            <li><Link href="/#how">How it works</Link></li>
            <li>
              <a className="gh" href={REPO_URL} rel="noopener noreferrer" target="_blank">
                <GitHubIcon /><span>Source</span>
              </a>
            </li>
          </ul>
        </nav>
        <span className="status-pill"><span className="dot" aria-hidden="true" />Recorded runs</span>
      </div>
    </header>
  );
}
