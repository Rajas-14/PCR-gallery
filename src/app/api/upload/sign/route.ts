import { NextResponse } from "next/server";
import { z } from "zod";
import { cloudinary } from "@/lib/cloudinary";
import { isAdminAuthenticated } from "@/lib/adminAuth";

const signSchema = z.object({
  eventSlug: z.string().min(1),
});

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = signSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Missing eventSlug" }, { status: 400 });
  }

  const timestamp = Math.round(Date.now() / 1000);
  const folder = `pcr-gallery/${parsed.data.eventSlug}`;

  const signature = cloudinary.utils.api_sign_request(
    { timestamp, folder },
    process.env.CLOUDINARY_API_SECRET!
  );

  return NextResponse.json({
    timestamp,
    signature,
    folder,
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
  });
}