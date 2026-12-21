import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { buildPhotoUrls } from "@/lib/cloudinary";
import { isAdminAuthenticated } from "@/lib/adminAuth";

const photoSchema = z.object({
  eventId: z.string().min(1),
  chapterId: z.string().nullable().optional(),
  publicId: z.string().min(1),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  isFeatured: z.boolean().default(false),
  exifJson: z.record(z.string(), z.union([z.string(), z.number()])).nullable().optional(),
});

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = photoSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid photo payload" }, { status: 400 });
  }

  const photographer = await prisma.user.findFirst({
    where: { role: "ADMIN" },
  });

  if (!photographer) {
    return NextResponse.json({ error: "No photographer user found" }, { status: 500 });
  }

  const { thumbUrl, webUrl } = buildPhotoUrls(parsed.data.publicId);

  const photo = await prisma.photo.create({
    data: {
      eventId: parsed.data.eventId,
      chapterId: parsed.data.chapterId || null,
      photographerId: photographer.id,
      thumbUrl,
      webUrl,
      originalKey: parsed.data.publicId,
      width: parsed.data.width,
      height: parsed.data.height,
      isFeatured: parsed.data.isFeatured,
      exifJson: parsed.data.exifJson ?? undefined,
    },
  });

  return NextResponse.json({ photo }, { status: 201 });
}