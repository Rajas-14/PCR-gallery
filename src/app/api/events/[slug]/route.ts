import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { cloudinary } from "@/lib/cloudinary";
import { isAdminAuthenticated } from "@/lib/adminAuth";

const patchSchema = z.object({
  isPublished: z.boolean(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await params;
  const body = await request.json().catch(() => null);
  const parsed = patchSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }

  const updated = await prisma.event.update({
    where: { slug },
    data: { isPublished: parsed.data.isPublished },
  });

  return NextResponse.json({ event: updated });
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { slug } = await params;
  const event = await prisma.event.findUnique({
    where: { slug },
    include: { photos: { select: { originalKey: true } } },
  });

  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  for (const photo of event.photos) {
    if (photo.originalKey && !photo.originalKey.startsWith("samples/")) {
      await cloudinary.uploader.destroy(photo.originalKey).catch(() => null);
    }
  }

  await prisma.event.delete({ where: { id: event.id } });
  return NextResponse.json({ ok: true });
}