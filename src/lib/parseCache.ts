import { compileFunction, type ParseResult } from '../parser/parse';

const cache = new Map<string, ParseResult>();

/** Parse once per distinct expression and share the result (single source of truth). */
export function parseCached(text: string): ParseResult {
  const hit = cache.get(text);
  if (hit) return hit;
  const r = compileFunction(text);
  cache.set(text, r);
  if (cache.size > 60) cache.delete(cache.keys().next().value as string);
  return r;
}
