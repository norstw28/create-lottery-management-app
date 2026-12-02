// โมเดลข้อมูลหลักของโปรแกรมตัดหวย

export type Play = "straight" | "tote";
export type Pos = "top" | "bottom";
export type EntryStatus = "normal" | "half" | "closed";
export type RuleStatus = "closed" | "half";

export interface Entry {
  id: string;
  number: string;
  digits: 1 | 2 | 3;
  play: Play;
  pos: Pos;
  stake: number;
  rate: number;
  status: EntryStatus;
  source: "manual" | "chat";
  at: number;
}

export interface Rule {
  id: string;
  number: string;
  status: RuleStatus;
  rate: number | null;
  note: string;
}

export interface AppState {
  entries: Entry[];
  rules: Rule[];
  rates: Record<string, number>;
  threshold: number;
  updatedAt: number;
}

export interface BillRow {
  id: string;
  label: string;
  day: string;
  totalStake: number;
  maxRisk: number;
  entries: Entry[];
  createdAt: string;
  /** บิลที่ยังส่งขึ้นเซิร์ฟเวอร์ไม่สำเร็จ */
  pending?: boolean;
  /** ซ่อนบิลที่ลบแล้วออกจากผลรวม/ประวัติที่ยังไม่ได้ซิงก์ */
  deletedAt?: string;
}

export const DEFAULT_RATES: Record<string, number> = {
  "1|straight|top": 3.2,
  "1|straight|bottom": 4.2,
  "2|straight|top": 90,
  "2|straight|bottom": 90,
  "2|tote|top": 45,
  "2|tote|bottom": 45,
  "3|straight|top": 800,
  "3|straight|bottom": 800,
  "3|tote|top": 120,
  "3|tote|bottom": 120,
};

export const RATE_LABELS: { key: string; digits: number; play: Play; pos: Pos }[] = [
  { key: "2|straight|top", digits: 2, play: "straight", pos: "top" },
  { key: "2|straight|bottom", digits: 2, play: "straight", pos: "bottom" },
  { key: "2|tote|top", digits: 2, play: "tote", pos: "top" },
  { key: "2|tote|bottom", digits: 2, play: "tote", pos: "bottom" },
  { key: "3|straight|top", digits: 3, play: "straight", pos: "top" },
  { key: "3|straight|bottom", digits: 3, play: "straight", pos: "bottom" },
  { key: "3|tote|top", digits: 3, play: "tote", pos: "top" },
  { key: "3|tote|bottom", digits: 3, play: "tote", pos: "bottom" },
  { key: "1|straight|top", digits: 1, play: "straight", pos: "top" },
  { key: "1|straight|bottom", digits: 1, play: "straight", pos: "bottom" },
];

export const rateKey = (digits: number, play: Play, pos: Pos) =>
  `${digits}|${play}|${pos}`;

export const baseRate = (
  rates: Record<string, number>,
  digits: number,
  play: Play,
  pos: Pos,
) => rates[rateKey(digits, play, pos)] ?? DEFAULT_RATES[rateKey(digits, play, pos)] ?? 0;

/** เรทที่ได้จริงหลังหัก "จ่ายครึ่ง" และกันสถานะ "ปิดรับ" */
export const effectiveRate = (e: Entry) => {
  if (e.status === "closed") return 0;
  return e.status === "half" ? e.rate / 2 : e.rate;
};

/** เงินที่ต้องจ่ายถ้าเลขนี้ถูก */
export const payout = (e: Entry) => e.stake * effectiveRate(e);

export const uid = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

const nf = new Intl.NumberFormat("en-US");
export const money = (n: number) => {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded)
    ? nf.format(rounded)
    : rounded.toLocaleString("en-US", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
};

export const baht = (n: number) => `${money(n)} บาท`;

export const todayKey = (d = new Date()) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(
    d.getDate(),
  ).padStart(2, "0")}`;

export const thaiDate = (d = new Date()) =>
  `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(
    2,
    "0",
  )}/${d.getFullYear() + 543}`;

export const thaiTime = (d = new Date()) =>
  `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export const betLabel = (e: Pick<Entry, "digits" | "play" | "pos">) => {
  const kind = e.digits === 1 ? "วิ่ง" : `${e.digits} ตัว`;
  const play = e.play === "tote" ? "โต๊ด" : "เต็ง";
  const pos = e.pos === "top" ? "บน" : "ล่าง";
  if (e.digits === 1) return `วิ่ง${pos}`;
  if (e.digits === 2) return e.play === "tote" ? `${kind} โต๊ด ${pos}` : `${kind} ${pos}`;
  return `${kind} ${play} ${pos}`;
};

/** กลุ่มความเสี่ยง: รวมทุกยอดที่ผูกกับเลขเดียวกัน */
export interface RiskGroup {
  key: string;
  number: string;
  digits: number;
  stake: number;
  risk: number;
  entries: Entry[];
}

export const buildRiskGroups = (entries: Entry[]): RiskGroup[] => {
  const map = new Map<string, RiskGroup>();
  for (const e of entries) {
    const key = `${e.digits}|${e.number}`;
    let g = map.get(key);
    if (!g) {
      g = { key, number: e.number, digits: e.digits, stake: 0, risk: 0, entries: [] };
      map.set(key, g);
    }
    g.stake += e.stake;
    g.risk += payout(e);
    g.entries.push(e);
  }
  return [...map.values()].sort((a, b) => b.risk - a.risk);
};

export interface Summary {
  totalStake: number;
  totalPayout: number;
  maxRisk: number;
  count: number;
  overCount: number;
}

export const summarize = (entries: Entry[], threshold: number): Summary => {
  const groups = buildRiskGroups(entries);
  const totalStake = entries.reduce((s, e) => s + e.stake, 0);
  const totalPayout = entries.reduce((s, e) => s + payout(e), 0);
  const maxRisk = groups.length ? groups[0].risk : 0;
  return {
    totalStake,
    totalPayout,
    maxRisk,
    count: entries.length,
    overCount: groups.filter((g) => g.risk > threshold).length,
  };
};

/** ตรวจเลขอั้น — คืนกฎที่เจอ (ถ้ามี) */
export const findRule = (rules: Rule[], number: string) =>
  rules.find((r) => r.number === number) ?? null;

export const STORAGE_KEY = "cutlotto.v1";
