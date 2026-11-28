import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { appState } from "@/db/schema";
import { DEFAULT_RATES, type AppState } from "@/lib/lotto";

const STATE_ID = "default";

const emptyState: AppState = {
  entries: [],
  rules: [],
  rates: { ...DEFAULT_RATES },
  threshold: 50000,
  updatedAt: 0,
};

export async function GET() {
  try {
    const rows = await db
      .select()
      .from(appState)
      .where(eq(appState.id, STATE_ID))
      .limit(1);
    if (!rows.length) {
      return NextResponse.json(emptyState);
    }
    return NextResponse.json(rows[0].payload as AppState);
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load state" },
      { status: 500 },
    );
  }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as AppState;
    await db
      .insert(appState)
      .values({
        id: STATE_ID,
        payload: body,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: appState.id,
        set: {
          payload: body,
          updatedAt: new Date(),
        },
      });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to save state" },
      { status: 500 },
    );
  }
}
