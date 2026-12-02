import { DEFAULT_RATES, uid, type Entry, type Play, type Pos } from "./lotto";

export interface ParsedBet {
  number: string;
  digits: 1 | 2 | 3;
  play: Play;
  pos: Pos;
  stake: number;
  raw: string;
}

export interface ParseResult {
  bets: ParsedBet[];
  skipped: string[];
  lines: number;
}

/** แปลงเลขไทย/ฟูลเวิร์ก/คอมมา (หลักพัน) ให้เป็น ASCII */
export function normalize(text: string): string {
  return text
    .replace(/[๐-๙]/g, (d) => String("๐๑๒๓๔๕๖๗๘๙".indexOf(d)))
    .replace(/[０-９]/g, (d) => String(d.charCodeAt(0) - 0xff10))
    .replace(/(\d),(?=\d{3}(?!\d))/g, "$1");
}

const AMOUNT_EQ = /[=×*]\s*(\d{1,7})(?!\d)/;
const AMOUNT_UNIT = /(\d{1,7})\s*(?:บาท|฿|บ\.|baht)(?![\d])/i;
const UNIT_LEAD = /(?:ราคา|ยอด|จ่าย)\s*(\d{1,7})(?!\d)/;

function takeAmount(line: string): { amount: number | null; rest: string } {
  for (const re of [AMOUNT_EQ, AMOUNT_UNIT, UNIT_LEAD]) {
    const m = line.match(re);
    if (m && m.index !== undefined) {
      return {
        amount: parseInt(m[1], 10),
        rest: (line.slice(0, m.index) + " " + line.slice(m.index + m[0].length)).trim(),
      };
    }
  }
  return { amount: null, rest: line };
}

function digitsOf(n: string): 1 | 2 | 3 {
  if (n.length <= 1) return 1;
  if (n.length === 2) return 2;
  return 3;
}

/** เลขกลับ: 12 → 12/21, 456 → ทั้ง 6 แบบ (ไม่ซ้ำเลขเบิ้ล) */
function permutations(n: string): string[] {
  if (n.length < 2 || n.length > 3) return [n];
  const out = new Set<string>();
  const walk = (prefix: string, rest: string) => {
    if (!rest) {
      out.add(prefix);
      return;
    }
    for (let i = 0; i < rest.length; i++) {
      walk(prefix + rest[i], rest.slice(0, i) + rest.slice(i + 1));
    }
  };
  walk("", n);
  return [...out];
}

const hasAmountMarker = (s: string) =>
  /[=×*]/.test(s) || /(?:บาท|฿|บ\.|baht)/i.test(s) || /(?:ราคา|ยอด|จ่าย)\s*\d/.test(s);

/**
 * แยกบรรทัดที่มีตัวคั่น / หรือ ;
 * รองรับ "12/34/56 100" โดยให้ทุกเลขใช้ราคา 100 ร่วมกัน
 * และ "12/34=100" = ออก 2 รายการ รายการละ 100
 */
function splitParts(line: string): { text: string; shared: number | null }[] | null {
  if (!/[\/;]/.test(line) || !/\d/.test(line)) return null;
  const parts = line.split(/[\/;]+/).map((p) => p.trim()).filter(Boolean);
  if (parts.length <= 1) return null;

  const last = parts[parts.length - 1];
  const amountMatch = last.match(/(\d{1,7})\s*$/);
  const shared = amountMatch ? parseInt(amountMatch[1], 10) : null;

  // ท่อนก่อนหน้าเป็นเลขล้วน (อาจมีคำกำกับ) และท่อนสุดท้ายมีราคา
  // ถือว่าราคาเดียวใช้ร่วมกัน เช่น 12/34/56=100
  const prior = parts.slice(0, -1);
  const bareNumberPart = (p: string) => {
    const cleaned = p
      .replace(/^(?:[23]\s*ตัว|เต็ง|โต[๊็]?ด|บน|ล่าง|บนล่าง|วิ่ง)+\s*/g, "")
      .trim();
    return /^\d{1,3}$/.test(cleaned);
  };
  const canShare =
    shared !== null &&
    shared > 0 &&
    prior.every((p) => /\d/.test(p) && !hasAmountMarker(p) && bareNumberPart(p));

  if (canShare) {
    // ท่อนสุดท้ายมีราคาของตัวเองอยู่แล้ว ท่อนก่อนหน้าใช้ราคาเดียวกัน
    return parts.map((p, i) => ({ text: p, shared: i < parts.length - 1 ? shared : null }));
  }
  return parts.map((p) => ({ text: p, shared: null }));
}

function parseLine(
  rawLine: string,
  out: ParsedBet[],
  skipped: string[],
  sharedAmount: number | null = null,
): void {
  const line = normalize(rawLine).trim();
  if (!line) return;

  const parts = splitParts(line);
  if (parts) {
    parts.forEach((p) => parseLine(p.text, out, skipped, p.shared));
    return;
  }

  const taken = takeAmount(line);
  let amount = taken.amount ?? sharedAmount;
  const rest = taken.rest;
  if (!/\d/.test(rest)) return;

  const typeMatch = rest.match(/(\d{1})\s*ตัว/);
  const isRun = /วิ่ง/.test(rest);
  const isRood = /ร[ูุ]ด/.test(rest);
  const isRoodFront = isRood && /หน้า/.test(rest);
  const isRoodBack = isRood && /หลัง/.test(rest);
  const isTote = /โต[๊็]?ด|โตด/.test(rest);
  const isFlip = /กลับ/.test(rest);
  const hasTop = /บน/.test(rest);
  const hasBottom = /ล่าง/.test(rest);
  const both = hasTop && hasBottom;

  const tokens: { v: string; i: number }[] = [];
  const re = /(\d{1,7})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(rest)) !== null) tokens.push({ v: m[1], i: m.index });
  if (!tokens.length) return;

  const candidates: string[] = [];
  let lastCandidate: string | null = null;

  for (const t of tokens) {
    const after = rest.slice(t.i + t.v.length, t.i + t.v.length + 8);
    const isType = /^\s*ตัว/.test(after) && (t.v === "2" || t.v === "3");
    if (isType) continue;
    const isHuge = t.v.length >= 4;
    if (amount === null && isHuge && lastCandidate === null) {
      lastCandidate = t.v;
      continue;
    }
    candidates.push(t.v);
  }

  let stake = amount;
  if (stake === null && lastCandidate !== null && candidates.length >= 1) {
    stake = parseInt(lastCandidate, 10);
  } else if (stake === null && sharedAmount !== null && candidates.length >= 1) {
    // ราคาจากท่อนสุดท้ายของกลุ่ม (เช่น 12/34/56 100)
    stake = sharedAmount;
  } else if (stake === null && candidates.length >= 2) {
    const tail = candidates[candidates.length - 1];
    const val = parseInt(tail, 10);
    if (val >= 10) {
      stake = val;
      candidates.pop();
    }
  }

  if (stake === null || stake <= 0 || !candidates.length) {
    skipped.push(rawLine.trim());
    return;
  }

  const positions: Pos[] = both ? ["top", "bottom"] : [hasBottom ? "bottom" : "top"];

  for (const rawNumber of candidates) {
    if (isRoodFront || isRoodBack) {
      const base = rawNumber.slice(-1);
      for (let d = 0; d <= 9; d++) {
        const num = isRoodFront ? `${base}${d}` : `${d}${base}`;
        for (const pos of positions) {
          out.push({ number: num, digits: 2, play: "straight", pos, stake, raw: rawLine.trim() });
        }
      }
      continue;
    }

    const numbers = isFlip ? permutations(rawNumber) : [rawNumber];
    for (const n of numbers) {
      const digits: 1 | 2 | 3 = isRun
        ? 1
        : typeMatch && typeMatch[1] === "3" && n.length !== 2
          ? 3
          : digitsOf(n);
      const play: Play = isTote && digits > 1 ? "tote" : "straight";
      for (const pos of positions) {
        out.push({ number: n, digits, play, pos, stake, raw: rawLine.trim() });
      }
    }
  }
}

/** แยกเลข+ราคาจากข้อความแชท (LINE / Messenger) */
export function parseChat(text: string): ParseResult {
  const bets: ParsedBet[] = [];
  const skipped: string[] = [];
  const lines = text.split(/\r?\n/);
  for (const l of lines) parseLine(l, bets, skipped);

  const merged: ParsedBet[] = [];
  for (const b of bets) {
    const hit = merged.find(
      (x) => x.number === b.number && x.digits === b.digits && x.play === b.play && x.pos === b.pos,
    );
    if (hit) hit.stake += b.stake;
    else merged.push({ ...b });
  }
  return { bets: merged, skipped: skipped.filter(Boolean), lines: lines.length };
}

export const toEntries = (
  bets: ParsedBet[],
  rules: { number: string; status: string; rate: number | null }[],
  rates: Record<string, number>,
): Entry[] =>
  bets.map((b) => {
    const rule = rules.find((r) => r.number === b.number) ?? null;
    const base =
      rates[`${b.digits}|${b.play}|${b.pos}`] ??
      DEFAULT_RATES[`${b.digits}|${b.play}|${b.pos}`] ??
      0;
    return {
      id: uid(),
      number: b.number,
      digits: b.digits,
      play: b.play,
      pos: b.pos,
      stake: b.stake,
      rate: rule?.rate ?? base,
      status:
        rule?.status === "closed"
          ? ("closed" as const)
          : rule?.status === "half" && !rule.rate
            ? ("half" as const)
            : ("normal" as const),
      source: "chat" as const,
      at: Date.now(),
    };
  });
