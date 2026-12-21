import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/adminAuth";
const createEventSchema = z.object({
  title: z.string().min(2).max(100),
  eventDate: z.string().min(1),
  location: z.string().min(2).max(120),
  pin: z.string().min(4).max(8),
  chapters: z.string().optional(), // comma-separated, e.g. "Inauguration, Performances, Crowd"
  isPublished: z.boolean().default(true),
});

function toSlug(title: string) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = createEventSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please fill in title, date, location, and a 4–8 digit PIN." },
      { status: 400 }
    );
  }

  const baseSlug = toSlug(parsed.data.title);
  const existing = await prisma.event.findUnique({ where: { slug: baseSlug } });
  const slug = existing ? `${baseSlug}-${Date.now().toString().slice(-4)}` : baseSlug;

  const pinHash = await bcrypt.hash(parsed.data.pin.trim(), 10);

  const chapterNames = (parsed.data.chapters || "Highlights, Main Event, Crowd")
    .split(",")
    .map((c) => c.trim())
    .filter(Boolean);

  const uniqueChapters = Array.from(new Set(chapterNames));

  const event = await prisma.event.create({
    data: {
      slug,
      title: parsed.data.title.trim(),
      eventDate: new Date(parsed.data.eventDate),
      location: parsed.data.location.trim(),
      accessPinHash: pinHash,
      isPublished: parsed.data.isPublished,
      chapters: {
        create: uniqueChapters.map((name, idx) => ({
          name,
          sortOrder: idx,
        })),
      },
    },
    include: {
      chapters: true,
      _count: { select: { photos: true, metrics: true } },
    },
  });

  return NextResponse.json({ event }, { status: 201 });
}