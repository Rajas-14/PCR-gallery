import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Camera, Calendar, MapPin, QrCode } from "lucide-react";


export default async function HomePage() {
  const events = await prisma.event.findMany({
    where: { isPublished: true },
    orderBy: { eventDate: "desc" },
    include: { _count: { select: { photos: true } } },
  });

  return (
    <main className="min-h-screen bg-[#09090B] text-zinc-100 px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-5xl">
        <header className="mb-10 flex items-center justify-between border-b border-zinc-800 pb-6">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium tracking-widest uppercase text-zinc-400">
              <Camera className="h-4 w-4" />
              Photo Circle RAIT
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              Smart Event Galleries
            </h1>
          </div>
          <span className="rounded-full border border-zinc-800 bg-zinc-900 px-3 py-1 text-xs text-zinc-400">
            {events.length} Live {events.length === 1 ? "Event" : "Events"}
          </span>
        </header>

        <div className="grid gap-6 sm:grid-cols-2">
          {events.map((event) => (
            <div
              key={event.id}
              className="group overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 transition hover:border-zinc-600"
            >
              {event.coverPhotoUrl && (
                <div className="aspect-[16/9] w-full overflow-hidden bg-zinc-900">
                  <img
                    src={event.coverPhotoUrl}
                    alt={event.title}
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
              )}
              <div className="p-5">
                <h2 className="text-xl font-semibold">{event.title}</h2>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-zinc-400">
                  <span className="flex items-center gap-1">
                    <Calendar className="h-3.5 w-3.5" />
                    {new Date(event.eventDate).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" />
                    {event.location}
                  </span>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3">
                  <Link
                    href={`/e/${event.slug}`}
                    className="flex-1 rounded-xl bg-zinc-100 px-4 py-2.5 text-center text-sm font-medium text-zinc-950 transition hover:bg-white"
                  >
                    Open Gallery ({event._count.photos} frames)
                  </Link>
                  <a
                    href={`/api/events/${event.slug}/qr`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-xl border border-zinc-800 px-3.5 py-2.5 text-sm text-zinc-300 transition hover:border-zinc-600 hover:text-white"
                    title="View Event QR Code"
                  >
                    <QrCode className="h-4 w-4" />
                    QR
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}