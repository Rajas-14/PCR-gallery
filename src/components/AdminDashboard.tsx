"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  QrCode,
  Upload,
  ExternalLink,
  Camera,
  CalendarDays,
  ScanLine,
  Eye,
  Download,
  Heart,
  Trash2,
  EyeOff,
  ArrowLeft,
} from "lucide-react";

type AdminEventRow = {
  id: string;
  slug: string;
  title: string;
  eventDate: string;
  location: string;
  isPublished: boolean;
  photoCount: number;
  chapterCount: number;
  qrScans: number;
  views: number;
  downloads: number;
  favorites: number;
};

interface AdminDashboardProps {
  events: AdminEventRow[];
  totals: {
    events: number;
    photos: number;
    qrScans: number;
    views: number;
    downloads: number;
    favorites: number;
  };
}

export default function AdminDashboard({ events, totals }: AdminDashboardProps) {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [eventDate, setEventDate] = useState(new Date().toISOString().slice(0, 10));
  const [location, setLocation] = useState("RAIT Campus, Nerul");
  const [pin, setPin] = useState("");
  const [chapters, setChapters] = useState("Inauguration, Performances, Crowd");
  const [submitting, setSubmitting] = useState(false);
  const [busySlug, setBusySlug] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  async function handleCreateEvent(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setSubmitting(true);

    try {
      const res = await fetch("/api/events", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          eventDate,
          location,
          pin,
          chapters,
          isPublished: true,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Could not create event.");
        setSubmitting(false);
        return;
      }

      setSuccessMsg(`Created "${data.event.title}" (PIN: ${pin}) — ready for uploads!`);
      setTitle("");
      setPin("");
      setSubmitting(false);
      router.refresh();
    } catch {
      setError("Network error while creating event.");
      setSubmitting(false);
    }
  }

  async function handleTogglePublish(ev: AdminEventRow) {
    setBusySlug(ev.slug);
    try {
      const res = await fetch(`/api/events/${ev.slug}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: !ev.isPublished }),
      });
      if (res.ok) router.refresh();
    } finally {
      setBusySlug(null);
    }
  }

  async function handleDeleteEvent(ev: AdminEventRow) {
    if (
      !window.confirm(
        `Delete "${ev.title}" and all ${ev.photoCount} photos from Neon & Cloudinary?`
      )
    ) {
      return;
    }

    setBusySlug(ev.slug);
    try {
      const res = await fetch(`/api/events/${ev.slug}`, { method: "DELETE" });
      if (res.ok) router.refresh();
    } finally {
      setBusySlug(null);
    }
  }

  const statCards = [
    { label: "Total Events", value: totals.events, icon: CalendarDays },
    { label: "Hosted Frames", value: totals.photos, icon: Camera },
    { label: "QR Unlocks", value: totals.qrScans, icon: ScanLine },
    { label: "Lightbox Views", value: totals.views, icon: Eye },
    { label: "Downloads", value: totals.downloads, icon: Download },
    { label: "Saved / Favs", value: totals.favorites, icon: Heart },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 pb-6">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Public Portal
          </Link>
          <h1 className="mt-2 text-2xl font-semibold tracking-tight sm:text-3xl">
            PCR Admin Dashboard
          </h1>
          <p className="mt-1 text-xs text-zinc-400">
            Create events, generate QR codes, and track live gallery analytics
          </p>
        </div>

        <Link
          href="/admin/upload"
          className="inline-flex items-center gap-2 rounded-xl bg-zinc-100 px-4 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white"
        >
          <Upload className="h-4 w-4" />
          Batch Upload Photos
        </Link>
      </header>

      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="rounded-2xl border border-zinc-800 bg-zinc-950 p-4">
              <div className="flex items-center justify-between text-[11px] text-zinc-400">
                <span>{stat.label}</span>
                <Icon className="h-3.5 w-3.5 text-zinc-500" />
              </div>
              <p className="mt-2 text-2xl font-semibold">{stat.value}</p>
            </div>
          );
        })}
      </section>

      <section className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
        <h2 className="flex items-center gap-2 text-base font-semibold">
          <Plus className="h-4 w-4 text-zinc-400" />
          Create New Event Gallery
        </h2>

        <form onSubmit={handleCreateEvent} className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs text-zinc-400">Event Title</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Navratri Night 2026"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-zinc-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-zinc-400">Event Date</label>
            <input
              type="date"
              required
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-zinc-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-zinc-400">Location</label>
            <input
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="RAIT Auditorium, Nerul"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-zinc-500"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs text-zinc-400">
              Attendee Access PIN (4–8 digits)
            </label>
            <input
              type="text"
              inputMode="numeric"
              required
              minLength={4}
              maxLength={8}
              value={pin}
              onChange={(e) => setPin(e.target.value)}
              placeholder="e.g. 4820"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-zinc-500"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs text-zinc-400">
              Chapters (comma-separated)
            </label>
            <input
              type="text"
              value={chapters}
              onChange={(e) => setChapters(e.target.value)}
              placeholder="Inauguration, Performances, Crowd"
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3.5 py-2.5 text-sm text-white outline-none focus:border-zinc-500"
            />
          </div>

          {error && <p className="text-xs text-red-400 sm:col-span-2">{error}</p>}
          {successMsg && <p className="text-xs text-emerald-400 sm:col-span-2">{successMsg}</p>}

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={submitting}
              className="rounded-xl bg-zinc-100 px-5 py-2.5 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:opacity-50"
            >
              {submitting ? "Creating Event..." : "Create Event & Generate QR"}
            </button>
          </div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950">
        <div className="border-b border-zinc-800 px-6 py-4">
          <h2 className="text-base font-semibold">All PCR Events</h2>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-zinc-800 bg-zinc-900/50 text-zinc-400">
              <tr>
                <th className="px-6 py-3 font-medium">Event</th>
                <th className="px-3 py-3 font-medium">Status</th>
                <th className="px-3 py-3 font-medium">Frames</th>
                <th className="px-3 py-3 font-medium">QR / Views / DL</th>
                <th className="px-6 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {events.map((ev) => (
                <tr key={ev.id} className="hover:bg-zinc-900/30">
                  <td className="px-6 py-4">
                    <p className="font-medium text-zinc-100">{ev.title}</p>
                    <p className="text-[11px] text-zinc-500">
                      {ev.eventDate} · {ev.location}
                    </p>
                  </td>
                  <td className="px-3 py-4">
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-medium ${
                        ev.isPublished
                          ? "bg-emerald-500/15 text-emerald-300"
                          : "bg-zinc-800 text-zinc-400"
                      }`}
                    >
                      {ev.isPublished ? "Live" : "Hidden"}
                    </span>
                  </td>
                  <td className="px-3 py-4 text-zinc-200">{ev.photoCount}</td>
                  <td className="px-3 py-4 text-zinc-300">
                    {ev.qrScans} / {ev.views} / {ev.downloads}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => handleTogglePublish(ev)}
                        disabled={busySlug === ev.slug}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-2.5 py-1.5 text-zinc-300 hover:border-zinc-600 hover:text-white disabled:opacity-50"
                        title={ev.isPublished ? "Hide event" : "Publish event"}
                      >
                        {ev.isPublished ? (
                          <EyeOff className="h-3.5 w-3.5" />
                        ) : (
                          <Eye className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <a
                        href={`/api/events/${ev.slug}/qr`}
                        download={`${ev.slug}-qr.png`}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-2.5 py-1.5 text-zinc-300 hover:border-zinc-600 hover:text-white"
                        title="Download QR PNG"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                      </a>
                      <Link
                        href={`/e/${ev.slug}`}
                        className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1.5 text-zinc-100 hover:bg-zinc-700"
                      >
                        <ExternalLink className="h-3.5 w-3.5" /> Open
                      </Link>
                      <button
                        onClick={() => handleDeleteEvent(ev)}
                        disabled={busySlug === ev.slug}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-2.5 py-1.5 text-zinc-400 hover:border-red-500/60 hover:text-red-400 disabled:opacity-50"
                        title="Delete event"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}