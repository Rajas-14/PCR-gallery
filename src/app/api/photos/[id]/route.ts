import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cloudinary } from "@/lib/cloudinary";
import { isAdminAuthenticated } from "@/lib/adminAuth";

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const photo = await prisma.photo.findUnique({ where: { id } });
  if (!photo) {
    return NextResponse.json({ error: "Photo not found" }, { status: 404 });
  }

  // Delete real uploads from Cloudinary (skip seeded sample keys)
  if (photo.originalKey && !photo.originalKey.startsWith("samples/")) {
    await cloudinary.uploader.destroy(photo.originalKey).catch(() => null);
  }

  await prisma.photo.delete({ where: { id } });

  return NextResponse.json({ ok: true });
}