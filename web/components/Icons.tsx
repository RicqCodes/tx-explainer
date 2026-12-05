const PATHS: Record<string, string> = {
  read: 'M4 2h6l3 3v9H4zM10 2v3h3M6 8h5M6 11h5',
  decode: 'M3 4h10M3 8h10M3 12h6',
  money: 'M8 2v12M3 5h10M3 5l-1.5 4h3zM13 5l-1.5 4h3zM5 14h6',
  trace: 'M4 2v12M4 5h4v3h4M8 8v4h4',
  lookup: 'M3 5l5-3 5 3v6l-5 3-5-3zM3 5l5 3 5-3M8 8v6',
  report: 'M3 8l3.5 3.5L13 5',
};

export const TOOL_FAMILY: Record<string, keyof typeof PATHS> = {
  get_transaction: 'read',
  get_decoded_logs: 'decode',
  get_balance_changes: 'money',
  get_call_trace: 'trace',
  get_contract_info: 'lookup',
  lookup_selector: 'lookup',
  submit_report: 'report',
};

export function ToolIcon({ name }: { name: string }) {
  const d = PATHS[TOOL_FAMILY[name] ?? 'read'];
  return (
    <svg className="tool-icon" viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

export const TOOL_SHORT: Record<string, string> = {
  get_transaction: 'Transaction',
  get_decoded_logs: 'Events',
  get_balance_changes: 'Balances',
  get_call_trace: 'Call trace',
  get_contract_info: 'Contract',
  lookup_selector: 'Name lookup',
  submit_report: 'Report check',
};
