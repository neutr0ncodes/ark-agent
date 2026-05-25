import { NextResponse } from "next/server";
import { isAddress } from "viem";
import {
  clearSessionAddress,
  getSessionAddress,
  setSessionAddress,
} from "@/lib/auth/session";

export const runtime = "nodejs";

export async function GET() {
  const address = await getSessionAddress();
  return NextResponse.json({ address });
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const address = typeof body?.address === "string" ? body.address : "";

    if (!isAddress(address)) {
      return NextResponse.json({ error: "Invalid wallet address." }, { status: 400 });
    }

    const checksummed = await setSessionAddress(address);
    return NextResponse.json({ address: checksummed });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : String(error) },
      { status: 400 },
    );
  }
}

export async function DELETE() {
  await clearSessionAddress();
  return NextResponse.json({ ok: true });
}
