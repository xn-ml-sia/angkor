import type { WarmEvent } from "../contract";

const RULES: Array<{ event: WarmEvent; pattern: RegExp }> = [
  { event: "naga", pattern: /\bnaga\b/i },
  { event: "storm", pattern: /\b(storm|monsoon)\b/i },
  { event: "rain", pattern: /\brain\b/i },
  { event: "night", pattern: /\bnight\b/i },
  { event: "dawn", pattern: /\bdawn\b/i },
  { event: "lanterns", pattern: /\blanterns?\b/i },
  { event: "rainbow", pattern: /\brainbow\b/i },
];

export function keywordsIn(text: string): WarmEvent[] {
  const found: WarmEvent[] = [];
  for (const rule of RULES) {
    if (rule.pattern.test(text)) found.push(rule.event);
  }
  return found;
}

export function newlyCompletedKeywords(previous: string, next: string): WarmEvent[] {
  const before = new Set(keywordsIn(previous));
  return keywordsIn(next).filter((event) => !before.has(event));
}
