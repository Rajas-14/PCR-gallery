import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import PinGate from "@/components/PinGate";
import EventGallery from "@/components/EventGallery";


export default async function EventPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;

  const event = await prisma.event.findUnique({
    where: { slug },
    include: {
      chapters: { orderBy: { sortOrder: "asc" } },
      photos: {
        orderBy: [{ isFeatured: "desc" }, { createdAt: "desc" }],
        include: {
          photographer: {
            select: { name: true, instagramHandle: true },
          },
        },
      },
    },
  });

  if (!event || !event.isPublished) {
    notFound();
  }

  const dateLabel = new Date(event.eventDate).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  const cookieStore = await cookies();
  const hasAccess = cookieStore.get(`pcr_access_${event.slug}`)?.value === "granted";

  if (!hasAccess) {
    return (
      <PinGate
        slug={event.slug}
        title={event.title}
        location={event.location}
        dateLabel={dateLabel}
      />
    );
  }

  const safePhotos = event.photos.map((p) => ({
    id: p.id,
    thumbUrl: p.thumbUrl,
    webUrl: p.webUrl,
    chapterId: p.chapterId,
    isFeatured: p.isFeatured,
    exifJson: (p.exifJson as Record<string, string | number> | null) ?? null,
    photographer: p.photographer,
  }));

  return (
    <EventGallery
      slug={event.slug}
      title={event.title}
      location={event.location}
      dateLabel={dateLabel}
      chapters={event.chapters.map((c) => ({ id: c.id, name: c.name }))}
      photos={safePhotos}
    />
  );
}