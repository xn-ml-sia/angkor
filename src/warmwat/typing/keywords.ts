import type { WatEvent } from "../host";

const RULES: Array<{ event: WatEvent; pattern: RegExp }> = [
  { event: "naga", pattern: /\bnaga\b/i },
  { event: "storm", pattern: /\b(storm|monsoon)\b/i },
  { event: "rain", pattern: /\brain\b/i },
  { event: "night", pattern: /\bnight\b/i },
  { event: "dawn", pattern: /\bdawn\b/i },
  { event: "lanterns", pattern: /\blanterns?\b/i },
  { event: "rainbow", pattern: /\brainbow\b/i },
  { event: "clear", pattern: /\bclear\b/i },
];

export function keywordsIn(text: string): WatEvent[] {
  const found: WatEvent[] = [];
  for (const rule of RULES) {
    if (rule.pattern.test(text)) found.push(rule.event);
  }
  return found;
}

export function newlyCompletedKeywords(previous: string, next: string): WatEvent[] {
  const before = new Set(keywordsIn(previous));
  return keywordsIn(next).filter((event) => !before.has(event));
}

export function addedCharacterCount(previous: string, next: string): number {
  const before = graphemes(previous);
  const after = graphemes(next);
  if (after.length <= before.length) return 0;
  return after.length - before.length;
}

function graphemes(text: string): string[] {
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    return Array.from(
      new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text),
      (part) => part.segment,
    );
  }
  return [...text];
}
