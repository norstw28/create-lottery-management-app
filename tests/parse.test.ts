import test from "node:test";
import assert from "node:assert/strict";
import { normalize, parseChat, toEntries } from "../src/lib/parse";
import { DEFAULT_RATES } from "../src/lib/lotto";

const find = (text: string, number: string, pos = "top", play = "straight") =>
  parseChat(text).bets.find(
    (b) => b.number === number && b.pos === pos && b.play === play,
  );

test("normalize แปลงเลขไทย คอมมา และฟูลเวิร์ก", () => {
  assert.equal(normalize("๒ ตัว ๔๕๖ = 1,000"), "2 ตัว 456 = 1000");
  assert.equal(normalize("１２３４"), "1234");
  assert.equal(normalize("1,000,000"), "1000000");
});

test("อ่านรูปแบบพื้นฐาน: 2 ตัว / 3 ตัว / เต็ง / โต๊ด / บน / ล่าง", () => {
  const r = parseChat(`3 ตัว บน 456 = 500
3 ตัว โต๊ด 645 500
2 ตัว ล่าง 89 200
2 ตัว บน 12 1,000
เต็ง 77 500`);
  assert.deepEqual(
    r.bets.map((b) => [b.number, b.digits, b.play, b.pos, b.stake]),
    [
      ["456", 3, "straight", "top", 500],
      ["645", 3, "tote", "top", 500],
      ["89", 2, "straight", "bottom", 200],
      ["12", 2, "straight", "top", 1000],
      ["77", 2, "straight", "top", 500],
    ],
  );
  assert.equal(r.skipped.length, 0);
});

test("เลขไทยและหน่วยบาททำงาน", () => {
  const r = parseChat("๒ ตัว ล่าง ๘๙ ๒๐๐ บาท");
  assert.equal(r.bets.length, 1);
  assert.deepEqual(
    (({ number, digits, pos, stake }) => ({ number, digits, pos, stake }))(r.bets[0]),
    { number: "89", digits: 2, pos: "bottom", stake: 200 },
  );
});

test("บนล่าง = ออก 2 รายการ", () => {
  const r = parseChat("3 ตัว บนล่าง 456 500");
  assert.equal(r.bets.length, 2);
  assert.deepEqual(r.bets.map((b) => b.pos).sort(), ["bottom", "top"]);
});

test("12/34/56 100 ใช้ราคาร่วมกัน ไม่ทำให้เลขหาย", () => {
  const r = parseChat("12/34/56 100");
  assert.deepEqual(
    r.bets.map((b) => [b.number, b.stake]),
    [
      ["12", 100],
      ["34", 100],
      ["56", 100],
    ],
  );
  assert.equal(r.skipped.length, 0);
});

test("คั่นรายการที่มีราคาของตัวเองด้วย / ได้", () => {
  const r = parseChat("12=50/34=100");
  assert.deepEqual(
    r.bets.map((b) => [b.number, b.stake]),
    [
      ["12", 50],
      ["34", 100],
    ],
  );
});

test("12/34=100 ใช้ราคา 100 ร่วมกัน 2 รายการ", () => {
  const r = parseChat("12/34=100");
  assert.deepEqual(
    r.bets.map((b) => [b.number, b.stake]),
    [
      ["12", 100],
      ["34", 100],
    ],
  );
});

test("ท่อนที่มีราคาตัวเองอยู่แล้วไม่ถูกทับด้วยราคาท่อนอื่น", () => {
  const r = parseChat("12 100/34 200");
  assert.deepEqual(
    r.bets.map((b) => [b.number, b.stake]),
    [
      ["12", 100],
      ["34", 200],
    ],
  );
});

test("เลขกลับ 2 ตัว และ 3 ตัว", () => {
  const two = parseChat("12 กลับ 100");
  assert.deepEqual(two.bets.map((b) => b.number).sort(), ["12", "21"]);
  const three = parseChat("456 กลับ = 100");
  assert.deepEqual(three.bets.map((b) => b.number).sort(), [
    "456", "465", "546", "564", "645", "654",
  ].sort());
});

test("เลขเบิ้ลกลับไม่ซ้ำ เช่น 11 กลับ", () => {
  const r = parseChat("11 กลับ 50");
  assert.equal(r.bets.length, 1);
  assert.equal(r.bets[0].stake, 50);
});

test("รูดหน้า / รูดหลัง ขยายเป็น 10 เลข", () => {
  const front = parseChat("รูดหน้า 5 100");
  assert.deepEqual(front.bets.map((b) => b.number), [
    "50", "51", "52", "53", "54", "55", "56", "57", "58", "59",
  ]);
  const back = parseChat("รูดหลัง 5 100");
  assert.deepEqual(back.bets.map((b) => b.number), [
    "05", "15", "25", "35", "45", "55", "65", "75", "85", "95",
  ]);
});

test("รวมรายการซ้ำในข้อความเดียว", () => {
  const r = parseChat("12 100\n12=50\n12 บน 25");
  assert.equal(r.bets.length, 1);
  assert.equal(r.bets[0].stake, 175);
});

test("บรรทัดที่ไม่มีราคาถูกข้าม", () => {
  const r = parseChat("ลูกค้าฝาก12\n12 100");
  assert.equal(r.bets.length, 1);
  assert.deepEqual(r.skipped, ["ลูกค้าฝาก12"]);
});

test("ไม่ตีความราคา 4 หลักเป็นเลขเมื่อมี = นำหน้า", () => {
  const r = parseChat("456=1000");
  assert.equal(r.bets.length, 1);
  assert.equal(r.bets[0].number, "456");
  assert.equal(r.bets[0].stake, 1000);
});

test("toEntries ใช้เรทพิเศษและเลขอั้น", () => {
  const parsed = parseChat("456=100\n78=50");
  assert.equal(parsed.bets.length, 2);
  const rules = [
    { number: "456", status: "half", rate: null },
    { number: "78", status: "closed", rate: null },
  ];
  const out = toEntries(parsed.bets, rules, { ...DEFAULT_RATES });
  assert.deepEqual(
    out.map((e) => ({ number: e.number, rate: e.rate, status: e.status })),
    [
      { number: "456", rate: 800, status: "half" },
      { number: "78", rate: 90, status: "closed" },
    ],
  );
  assert.equal(out[0].payout, undefined);
});
