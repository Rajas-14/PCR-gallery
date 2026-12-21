import { prisma } from "@/lib/prisma";
import AdminDashboard from "@/components/AdminDashboard";

export default async function AdminPage() {
  const [events, totalPhotos, totalQrScans] = await Promise.all([
    prisma.event.findMany({
      orderBy: { eventDate: "desc" },
      include: {
        _count: {
          select: {
            photos: true,
            chapters: true,
            metrics: { where: { actionType: "QR_SCAN" } },
          },
        },
      },
    }),
    prisma.photo.count(),
    prisma.eventMetric.count({ where: { actionType: "QR_SCAN" } }),
  ]);

  const rows = events.map((ev) => ({
    id: ev.id,
    slug: ev.slug,
    title: ev.title,
    eventDate: new Date(ev.eventDate).toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }),
    location: ev.location,
    isPublished: ev.isPublished,
    photoCount: ev._count.photos,
    qrScans: ev._count.metrics,
    chapterCount: ev._count.chapters,
  }));

  return (
    <main className="min-h-screen bg-[#09090B] px-4 py-10 text-zinc-100 sm:px-8">
      <AdminDashboard
        events={rows}
        totals={{
          events: events.length,
          photos: totalPhotos,
          qrScans: totalQrScans,
        }}
      />
    </main>
  );
}