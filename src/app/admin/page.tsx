import { prisma } from "@/lib/prisma";
import AdminDashboard from "@/components/AdminDashboard";

export default async function AdminPage() {
  const [events, totalPhotos, metricGroups] = await Promise.all([
    prisma.event.findMany({
      orderBy: { eventDate: "desc" },
      include: {
        _count: { select: { photos: true, chapters: true } },
        metrics: { select: { actionType: true } },
      },
    }),
    prisma.photo.count(),
    prisma.eventMetric.groupBy({
      by: ["actionType"],
      _count: { _all: true },
    }),
  ]);

  const totalsMap = Object.fromEntries(
    metricGroups.map((g) => [g.actionType, g._count._all])
  );

  const rows = events.map((ev) => {
    const countOf = (type: string) =>
      ev.metrics.filter((m) => m.actionType === type).length;

    return {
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
      chapterCount: ev._count.chapters,
      qrScans: countOf("QR_SCAN"),
      views: countOf("VIEW"),
      downloads: countOf("DOWNLOAD"),
      favorites: countOf("FAVORITE"),
    };
  });

  return (
    <main className="min-h-screen bg-[#09090B] px-4 py-10 text-zinc-100 sm:px-8">
      <AdminDashboard
        events={rows}
        totals={{
          events: events.length,
          photos: totalPhotos,
          qrScans: totalsMap.QR_SCAN ?? 0,
          views: totalsMap.VIEW ?? 0,
          downloads: totalsMap.DOWNLOAD ?? 0,
          favorites: totalsMap.FAVORITE ?? 0,
        }}
      />
    </main>
  );
}