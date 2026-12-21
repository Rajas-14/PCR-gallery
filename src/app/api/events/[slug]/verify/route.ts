import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const pinSchema = z.object({
  pin: z.string().min(4).max(8),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const body = await request.json().catch(() => null);
  const parsed = pinSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid PIN format" }, { status: 400 });
  }

  const event = await prisma.event.findUnique({ where: { slug } });

  if (!event || !event.isPublished) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  if (event.expiresAt && event.expiresAt < new Date()) {
    return NextResponse.json({ error: "This gallery link has expired" }, { status: 403 });
  }

  const isValid = await bcrypt.compare(parsed.data.pin, event.accessPinHash);
  if (!isValid) {
    return NextResponse.json({ error: "Incorrect PIN" }, { status: 401 });
  }

  await prisma.eventMetric.create({
    data: { eventId: event.id, actionType: "QR_SCAN" },
  });

  const response = NextResponse.json({ ok: true });
  response.cookies.set(`pcr_access_${event.slug}`, "granted", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return response;
}