import { NextResponse } from "next/server";
import QRCode from "qrcode";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  const event = await prisma.event.findUnique({
    where: { slug },
    select: { id: true, slug: true },
  });

  if (!event) {
    return NextResponse.json({ error: "Event not found" }, { status: 404 });
  }

  const origin = new URL(request.url).origin;
  const galleryUrl = `${origin}/e/${event.slug}`;

  const pngBuffer = await QRCode.toBuffer(galleryUrl, {
    width: 600,
    margin: 2,
    color: { dark: "#09090B", light: "#FFFFFF" },
  });

  return new NextResponse(new Uint8Array(pngBuffer), {
    headers: {
      "Content-Type": "image/png",
      "Cache-Control": "public, max-age=3600",
    },
  });
}