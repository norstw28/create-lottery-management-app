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

/** แปลงเลขไทย/ฟูลเวิช/เครื่องหมายคอมมา (พัน) ให้เป็น ASCII */
export function normalize(text: string): string {
  return text
    .replace(/[๐-๙]/g, (d) => String("๐๑๒๓๔๕๖๗๘๙".indexOf(d)))
    .replace(/[０-９]/g, (d) => String(d.charCodeAt(0) - 0xff10))
    .replace(/(\d{1,2}),(?=\d{3}(?!\d))/g, "$1");
}

const AMOUNT_EQ = /[=×*]\s*(\d{1,7})(?!\d)/;
const AMOUNT_UNIT = /(\d{1,7})\s*(?:บาท|฿|บ\.|baht)\b/i;
const UNIT_LEAD = /(?:ราคา|ยอด|จ่าย)\s*(\d{1,7})(?!\d)/;

function takeAmount(line: string): { amount: number | null; rest: string } {
  let m = line.match(AMOUNT_EQ);
  if (m && m.index !== undefined) {
    return {
      amount: parseInt(m[1], 10),
      rest: (line.slice(0, m.index) + " " + line.slice(m.index + m[0].length)).trim(),
    };
  }
  m = line.match(AMOUNT_UNIT);
  if (m && m.index !== undefined) {
    return {
      amount: parseInt(m[1], 10),
      rest: (line.slice(0, m.index) + " " + line.slice(m.index + m[0].length)).trim(),
    };
  }
  m = line.match(UNIT_LEAD);
  if (m && m.index !== undefined) {
    return {
      amount: parseInt(m[1], 10),
      rest: (line.slice(0, m.index) + " " + line.slice(m.index + m[0].length)).trim(),
    };
  }
  return { amount: null, rest: line };
}

function digitsOf(n: string): 1 | 2 | 3 {
  if (n.length <= 1) return 1;
  if (n.length === 2) return 2;
  return 3;
}

function parseLine(rawLine: string, out: ParsedBet[], skipped: string[]): void {
  const line = normalize(rawLine).trim();
  if (!line) return;

  // หลายรายการคั่นด้วย / หรือ ; แยกก่อน
  if (/[\/;]/.test(line) && /\d/.test(line)) {
    const parts = line.split(/[\/;]+/).filter((p) => /\d/.test(p));
    if (parts.length > 1) {
      parts.forEach((p) => parseLine(p, out, skipped));
      return;
    }
  }

  const { amount, rest } = takeAmount(line);
  if (!/\d/.test(rest)) return;

  // เก็บตำแหน่ง "N ตัว" กับ "รูด ... หน้า/หลัง"
  const typeMatch = rest.match(/(\d{1})\s*ตัว/);
  const isRun = /วิ่ง/.test(rest);
  const isRoodFront = /รูด/.test(rest) && /หน้า/.test(rest);
  const isRoodBack = /รูด/.test(rest) && /หลัง/.test(rest);
  const isTote = /โต๊ด/.test(rest);
  const hasTop = /บน/.test(rest);
  const hasBottom = /ล่าง/.test(rest);
  const both = hasTop && hasBottom;

  // เก็บตัวเลขทั้งหมดพร้อมตำแหน่ง
  const tokens: { v: string; i: number }[] = [];
  const re = /(\d{1,7})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(rest)) !== null) tokens.push({ v: m[1], i: m.index });

  if (!tokens.length) return;

  const bets: { v: string; typeToken: boolean }[] = [];
  let lastCandidate: string | null = null;

  for (let k = 0; k < tokens.length; k++) {
    const t = tokens[k];
    const after = rest.slice(t.i + t.v.length, t.i + t.v.length + 8);
    const isType = /^\s*ตัว/.test(after) && (t.v === "2" || t.v === "3");
    const isHuge = t.v.length >= 4; // เช่น 1000 / 12000 ที่ไม่มีเครื่องหมายนำหน้า
    if (isType) continue;
    if (amount === null && isHuge) {
      // ตัวเลข 4 หลักขึ้นไป = ราคา
      if (lastCandidate === null) {
        lastCandidate = t.v;
        continue;
      }
    }
    bets.push({ v: t.v, typeToken: false });
  }

  let stake = amount;
  if (stake === null && lastCandidate !== null && bets.length >= 1) {
    stake = parseInt(lastCandidate, 10);
  } else if (stake === null && bets.length >= 2) {
    const tail = bets[bets.length - 1].v;
    const val = parseInt(tail, 10);
    if (val >= 10) {
      stake = val;
      bets.pop();
    }
  }

  if (stake === null || stake <= 0) {
    skipped.push(rawLine.trim());
    return;
  }
  if (!bets.length) {
    skipped.push(rawLine.trim());
    return;
  }

  const positions: Pos[] = both ? ["top", "bottom"] : [hasBottom ? "bottom" : "top"];

  for (const b of bets) {
    const n = b.v;
    if (isRoodFront || isRoodBack) {
      // รูดหน้า 5 → 50-59, รูดหลัง 5 → 05-95 (เลขละยอดที่ระบุ)
      const base = n.slice(-1);
      for (let d = 0; d <= 9; d++) {
        const num = isRoodFront ? `${base}${d}` : `${d}${base}`;
        for (const pos of positions) {
          out.push({ number: num, digits: 2, play: "straight", pos, stake, raw: rawLine.trim() });
        }
      }
      continue;
    }
    const digits: 1 | 2 | 3 = isRun
      ? 1
      : typeMatch && typeMatch[1] === "3" && n.length !== 2
        ? 3
        : digitsOf(n);
    const play: Play = isTote ? "tote" : "straight";
    for (const pos of positions) {
      out.push({ number: n, digits, play, pos, stake, raw: rawLine.trim() });
    }
  }
}

/** แยกเลข+ราคาจากข้อความแชท (LINE / Messenger) */
export function parseChat(text: string): ParseResult {
  const bets: ParsedBet[] = [];
  const skipped: string[] = [];
  const lines = text.split(/\r?\n/);
  for (const l of lines) parseLine(l, bets, skipped);

  // รวมรายการซ้ำในรอบเดียว
  const merged: ParsedBet[] = [];
  for (const b of bets) {
    const hit = merged.find(
      (x) => x.number === b.number && x.digits === b.digits && x.play === b.play && x.pos === b.pos,
    );
    if (hit) hit.stake += b.stake;
    else merged.push(b);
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
