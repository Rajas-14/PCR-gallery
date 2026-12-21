import { prisma } from "@/lib/prisma";
import BatchUploader from "@/components/BatchUploader";

export default async function UploadPage() {
  const events = await prisma.event.findMany({
    orderBy: { eventDate: "desc" },
    include: {
      chapters: { orderBy: { sortOrder: "asc" } },
      photos: {
        orderBy: { createdAt: "desc" },
        select: { id: true, thumbUrl: true, chapterId: true },
      },
    },
  });

  return (
    <main className="min-h-screen bg-[#09090B] px-4 py-10 text-zinc-100">
      <BatchUploader events={events} />
    </main>
  );
}