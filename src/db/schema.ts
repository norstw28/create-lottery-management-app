import { jsonb, pgTable, text, timestamp, integer } from "drizzle-orm/pg-core";

/** สถานะแอปทั้งหมด (เลขอั้น, เรทราคา, รายการคีย์, วงเงิน) เก็บเป็นเอกสารเดียว */
export const appState = pgTable("app_state", {
  id: text("id").primaryKey(),
  payload: jsonb("payload").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

/** บิลที่กดบันทึกไว้ดูย้อนหลัง / ส่งต่อ */
export const bills = pgTable("bills", {
  id: text("id").primaryKey(),
  label: text("label").notNull(),
  day: text("day").notNull(),
  totalStake: integer("total_stake").notNull().default(0),
  maxRisk: integer("max_risk").notNull().default(0),
  entries: jsonb("entries").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});
