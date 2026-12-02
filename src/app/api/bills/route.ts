import { desc } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { bills } from "@/db/schema";
import type { Entry } from "@/lib/lotto";

interface CreateBillBody {
  id: string;
  label: string;
  day: string;
  totalStake: number;
  maxRisk: number;
  entries: Entry[];
}

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(bills)
      .orderBy(desc(bills.createdAt));
    return NextResponse.json(
      rows.map((r) => ({
        id: r.id,
        label: r.label,
        day: r.day,
        totalStake: r.totalStake,
        maxRisk: r.maxRisk,
        entries: r.entries as Entry[],
        createdAt: r.createdAt.toISOString(),
      })),
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load bills" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as CreateBillBody;
    if (!body?.id || !body?.label || !Array.isArray(body?.entries)) {
      return NextResponse.json({ error: "Invalid bill payload" }, { status: 400 });
    }
    // upsert ตาม id: คิวออฟไลน์อาจส่งบิลซ้ำได้โดยไม่อิง duplicate key
    const [saved] = await db
      .insert(bills)
      .values({
        id: body.id,
        label: body.label,
        day: body.day,
        totalStake: Math.round(body.totalStake ?? 0),
        maxRisk: Math.round(body.maxRisk ?? 0),
        entries: body.entries,
      })
      .onConflictDoUpdate({
        target: bills.id,
        set: {
          label: body.label,
          day: body.day,
          totalStake: Math.round(body.totalStake ?? 0),
          maxRisk: Math.round(body.maxRisk ?? 0),
          entries: body.entries,
        },
      })
      .returning();
    return NextResponse.json(
      {
        id: saved.id,
        label: saved.label,
        day: saved.day,
        totalStake: saved.totalStake,
        maxRisk: saved.maxRisk,
        entries: saved.entries as Entry[],
        createdAt: saved.createdAt.toISOString(),
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save bill" },
      { status: 500 },
    );
  }
}
