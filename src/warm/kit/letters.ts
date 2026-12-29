/**
 * Letter → family mapping, adapted from Warm Island's letters.js.
 * A grapheme always chooses the same family; index and seed pick the member.
 * Non-Latin signs, including Khmer, are matched by sound.
 */
import type { PieceFamily } from "../contract";
import { hash, hashString } from "./rng";

export type LatinFamily =
  | "a"
  | "b"
  | "c"
  | "d"
  | "e"
  | "f"
  | "g"
  | "h"
  | "i"
  | "j"
  | "k"
  | "l"
  | "m"
  | "n"
  | "o"
  | "p"
  | "q"
  | "r"
  | "s"
  | "t"
  | "u"
  | "v"
  | "w"
  | "x"
  | "y"
  | "z";

const KIND: Record<LatinFamily, PieceFamily> = {
  a: "living",
  e: "living",
  i: "living",
  o: "living",
  u: "living",
  y: "living",
  v: "living",
  c: "lamp",
  l: "lamp",
  b: "wood",
  d: "wood",
  f: "wood",
  g: "wood",
  h: "wood",
  j: "wood",
  m: "wood",
  p: "wood",
  w: "wood",
  z: "wood",
  k: "stone",
  n: "stone",
  q: "water",
  r: "stone",
  s: "stone",
  t: "stone",
  x: "stone",
};

const MEMBERS: Record<LatinFamily, readonly string[]> = {
  a: ["jungle-tree", "autumn-tree", "twin-canopy"],
  b: ["stilt-tower", "timber-shrine", "tall-house"],
  c: ["brazier", "fire-bowl"],
  d: ["round-shrine", "domed-hut"],
  e: ["reeds", "grass-fan", "fern-stand"],
  f: ["palisade", "rail-fence", "stake-row"],
  g: ["boat-shed", "timber-gate"],
  h: ["stilt-hut", "thatch-hut", "lean-to"],
  i: ["sugar-palm", "tall-palm", "twin-palms"],
  j: ["long-boat", "pier", "canoe"],
  k: ["prasat", "twin-prasat"],
  l: ["lantern-post", "hanging-lantern", "paper-lantern"],
  m: ["stilt-house", "porch-house"],
  n: ["gopura", "small-gate", "stone-arch"],
  o: ["lotus-bloom", "lotus-cluster", "water-lily"],
  p: ["banners", "cloth-pole", "prayer-cloth"],
  q: ["lotus-pool", "stone-basin"],
  r: ["laterite-rocks", "terrace-blocks", "boulder"],
  s: ["terrace-steps", "stair-shrine"],
  t: ["gallery", "gallery-corner", "stacked-shrine"],
  u: ["moss-mound", "fern-clump"],
  v: ["lily-pads", "lotus-garden"],
  w: ["walkway", "timber-bridge"],
  x: ["naga-rail", "naga-corner"],
  y: ["flower-bush", "frangipani"],
  z: ["storehouse", "granary"],
};

const SPECIAL: Record<string, LatinFamily> = {
  ø: "o",
  ß: "s",
  ł: "l",
  đ: "d",
  ð: "d",
  þ: "t",
  æ: "a",
  œ: "o",
  ı: "i",
};

function pair(chars: string, latin: string): Array<[string, LatinFamily]> {
  const signs = [...chars];
  const letters = latin.split(" ") as LatinFamily[];
  return signs.map((sign, i) => [sign, letters[i] ?? "a"]);
}

const SOUND = new Map<string, LatinFamily>([
  ...pair("अआइईउऊऋएऐओऔऑ", "a a i i u u r e e o o o"),
  ...pair(
    "कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहळक़ख़",
    "k k g g n c c j j n t t d d n t t d d n p f b b m y r l v s s s h l q k",
  ),
  ...pair("ািীুূেৈোৌ", "a i i u u e e o o"),
  ...pair("абвгдеёжзийклмнопрстуфхцчшщъыьэюяіїєґ", "a b v g d e e z z i i k l m n o p r s t u f h c c s s t i t e u y i i e g"),
  ...pair("αβγδεζηθικλμνξοπρστυφχψως", "a v g d e z i t i k l m n x o p r s t u f h p o s"),
  ...pair("אבגדהוזחטיכלמנסעפצקרשתךםןףץ", "a b g d h v z h t y k l m n s a p z q r s t k m n f z"),
  ...pair("ابتثجحخدذرزسشصضطظعغفقكلمنهوي", "a b t t j h k d d r z s s s d t z a g f q k l m n h w y"),
  ...pair("あいうえおアイウエオ", "a i u e o a i u e o"),
  ...pair("山木林森花草水川海火日月石田人家門船竹雨星光米茶", "k a a a o e q q q c l l r f h m n j i u l l f y"),
  // Khmer consonants, independent vowels, and digits' companion signs.
  ...pair("កខគឃងចឆជឈញដឋឌឍណតថទធនបផពភមយរលវឝឞសហឡអ", "k k k k n c c j j n d t d t n t t t t n b p p p m y r l v s s s h l a"),
  ...pair("ឥឦឧឩឪឫឬឭឮឯឰឱឲឳ", "i i u u u r r l l e e o o o"),
  ...pair("ាិីឹឺុូួើឿៀេែៃោៅ", "a i i y y u u u e y y e e e o o"),
]);

const BLOCK: Array<[number, number, string]> = [
  [0x1780, 0x17ff, "kcdntrpmlsy"],
  [0x3040, 0x30ff, "aiueokgszjtdnhbpmyrw"],
  [0x4e00, 0x9fff, "aoeiuyrskthmnbldq"],
  [0x0980, 0x0dff, "kgcjtdnpbmyrlvsh"],
];

const FALLBACK = "aeioukstnrlhmdbgcpfv";

export interface LetterChoice {
  grapheme: string;
  latin: LatinFamily | null;
  family: PieceFamily;
  member: string;
  big: boolean;
  digit: number;
}

const segmenter =
  typeof Intl !== "undefined" && "Segmenter" in Intl
    ? new Intl.Segmenter(undefined, { granularity: "grapheme" })
    : null;

export function splitGraphemes(text: string): string[] {
  if (segmenter) return Array.from(segmenter.segment(text), (part) => part.segment);
  return [...text];
}

function digitOf(grapheme: string): number {
  const code = grapheme.codePointAt(0) ?? -1;
  for (const zero of [48, 0x966, 0x9e6, 0x660, 0x6f0, 0xff10, 0xe50, 0x17e0]) {
    if (code >= zero && code < zero + 10) return code - zero;
  }
  return -1;
}

function isLetter(char: string): boolean {
  return /\p{L}/u.test(char);
}

export function soundOf(grapheme: string): LatinFamily | null {
  if (!grapheme) return null;
  const base = grapheme.normalize("NFD")[0] ?? grapheme;
  const lower = base.toLowerCase();
  if (lower >= "a" && lower <= "z") return lower as LatinFamily;

  const mapped = SOUND.get(lower) ?? SOUND.get(grapheme) ?? SOUND.get(base);
  if (mapped) return mapped;

  const special = SPECIAL[lower];
  if (special) return special;

  const code = lower.codePointAt(0) ?? 0;
  if (code >= 0xac00 && code <= 0xd7a3) {
    return "kkndtrmbpssajjccktph"[Math.floor((code - 0xac00) / 588)] as LatinFamily;
  }
  if (code >= 0x1100 && code <= 0x1112) {
    return "kkndtrmbpssajjccktph"[code - 0x1100] as LatinFamily;
  }
  for (const [start, end, set] of BLOCK) {
    if (code >= start && code <= end) {
      return set[hash(code) % set.length] as LatinFamily;
    }
  }
  if (isLetter(lower)) return FALLBACK[hash(code) % FALLBACK.length] as LatinFamily;
  return null;
}

function punctMember(grapheme: string): { member: string; family: PieceFamily } {
  if (/^[.\u0964\u0965\u3002\u06d4\uff0e\u2026\u17d4\u17d5]$/.test(grapheme)) {
    return { member: "stop-lamp", family: "lamp" };
  }
  if (/^[?\u061f\uff1f]$/.test(grapheme)) {
    return { member: "ask-stone", family: "stone" };
  }
  if (/^[!\uff01\u00a1]$/.test(grapheme)) {
    return { member: "bang-perch", family: "stone" };
  }
  if (/[,\u060c\u3001;:]/.test(grapheme)) {
    return { member: "comma-lotus", family: "living" };
  }
  if (/[-\u2010-\u2015_~+=/\\|]/.test(grapheme)) {
    return { member: "dash-log", family: "wood" };
  }
  return { member: "shell-stone", family: "stone" };
}

export function choosePiece(letter: string, index: number, seed: number): LetterChoice {
  const grapheme = splitGraphemes(letter)[0] ?? letter;
  const digit = digitOf(grapheme);
  if (digit >= 0) {
    return {
      grapheme,
      latin: null,
      family: "lamp",
      member: "digit-lanterns",
      big: false,
      digit,
    };
  }

  const latin = soundOf(grapheme);
  if (!latin) {
    const punct = punctMember(grapheme);
    return {
      grapheme,
      latin: null,
      family: punct.family,
      member: punct.member,
      big: false,
      digit: -1,
    };
  }

  const members = MEMBERS[latin];
  const salt = hashString(grapheme, seed);
  let slot = (hash(latin.charCodeAt(0), 71) + index + (salt % members.length)) % members.length;
  if (index > 0 && members.length > 1 && slot === (hash(latin.charCodeAt(0), 71) + (index - 1)) % members.length) {
    slot = (slot + 1) % members.length;
  }
  const member = members[slot] ?? members[0] ?? "prasat";
  const big = /^\p{Lu}/u.test(grapheme);

  return {
    grapheme,
    latin,
    family: KIND[latin],
    member,
    big,
    digit: -1,
  };
}

export function familyOf(letter: string): PieceFamily {
  return choosePiece(letter, 0, 0).family;
}
