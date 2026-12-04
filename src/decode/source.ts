const MAX_SOURCE_CHARS = 4000;

// Pulls one function out of verified source by brace matching. Interfaces declare the
// same name without a body, so a match with a body wins over a bare declaration.
export function extractFunction(sources: Record<string, string>, name: string): { file: string; code: string } | null {
  const re = new RegExp(`function\\s+${name.replace(/[^A-Za-z0-9_$]/g, '')}\\s*\\(`, 'g');
  let declaration: { file: string; code: string } | null = null;
  for (const [file, text] of Object.entries(sources)) {
    for (const m of text.matchAll(re)) {
      const found = bodyAt(text, m.index);
      if (found?.hasBody) return { file, code: found.code };
      if (found && !declaration) declaration = { file, code: found.code };
    }
  }
  return declaration;
}

function bodyAt(text: string, start: number): { code: string; hasBody: boolean } | null {
  const open = text.indexOf('{', start);
  const semi = text.indexOf(';', start);
  if (semi >= 0 && (open < 0 || semi < open)) return { code: text.slice(start, semi + 1), hasBody: false };
  if (open < 0) return null;
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    if (text[i] === '}' && --depth === 0) {
      const code = text.slice(start, i + 1);
      return { code: code.length > MAX_SOURCE_CHARS ? `${code.slice(0, MAX_SOURCE_CHARS)}\n… [cut]` : code, hasBody: true };
    }
  }
  return null;
}
