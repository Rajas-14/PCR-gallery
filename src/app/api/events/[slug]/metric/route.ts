import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const metricSchema = z.object({
  actionType: z.enum(["VIEW", "DOWNLOAD", "FAVORITE"]),
  photoId: z.string().optional(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;
  const body = await request.json().catch(() => null);
  const parsed = metricSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid metric payload" }, { status: 400 });
  }

  const event = await prisma.event.findUnique({
    where: { slug },
    select: { id: true },
  });

  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  await prisma.eventMetric.create({
    data: {
      eventId: event.id,
      photoId: parsed.data.photoId || null,
      actionType: parsed.data.actionType,
    },
  });

  return NextResponse.json({ ok: true });
}