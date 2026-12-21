export interface TextPart {
  text: string;
  match: boolean;
}

const escapeRegExp = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const matcher = (query: string) => {
  const q = query.trim();
  return q ? new RegExp(escapeRegExp(q), "giu") : null;
};

export const highlightParts = (text: string, query: string): TextPart[] => {
  const re = matcher(query);
  if (!re) return [{ text, match: false }];

  const parts: TextPart[] = [];
  let last = 0;
  for (const m of text.matchAll(re)) {
    const start = m.index ?? 0;
    if (start > last) parts.push({ text: text.slice(last, start), match: false });
    parts.push({ text: m[0], match: true });
    last = start + m[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last), match: false });
  return parts;
};

export const snippetAround = (text: string, query: string, before = 40): string => {
  const flat = text.replace(/\s+/g, " ").trim();
  const re = matcher(query);
  const index = re ? flat.search(re) : -1;
  if (index <= before) return flat;
  const cut = flat.lastIndexOf(" ", index - before);
  const start = cut === -1 ? index - before : cut + 1;
  return `…${flat.slice(start)}`;
};
