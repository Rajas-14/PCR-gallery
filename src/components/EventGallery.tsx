"use client";

import { useState, useEffect } from "react";
import { Heart, Download, QrCode, X, Camera, Sparkles, Loader2 } from "lucide-react";

type PhotoItem = {
  id: string;
  thumbUrl: string;
  webUrl: string;
  chapterId: string | null;
  isFeatured: boolean;
  exifJson: Record<string, string | number> | null;
  photographer: { name: string; instagramHandle: string | null };
};

interface EventGalleryProps {
  slug: string;
  title: string;
  location: string;
  dateLabel: string;
  chapters: { id: string; name: string }[];
  photos: PhotoItem[];
}

export default function EventGallery({
  slug,
  title,
  location,
  dateLabel,
  chapters,
  photos,
}: EventGalleryProps) {
  const [activeTab, setActiveTab] = useState<string>("all");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [selectedPhoto, setSelectedPhoto] = useState<PhotoItem | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [applyWatermark, setApplyWatermark] = useState(true);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem(`pcr_favs_${slug}`);
    if (saved) setFavorites(JSON.parse(saved));
  }, [slug]);

  function trackMetric(actionType: "VIEW" | "DOWNLOAD" | "FAVORITE", photoId?: string) {
    fetch(`/api/events/${slug}/metric`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actionType, photoId }),
    }).catch(() => null);
  }

  function openLightbox(photo: PhotoItem) {
    setSelectedPhoto(photo);
    trackMetric("VIEW", photo.id);
  }

  function toggleFavorite(photoId: string) {
    setFavorites((prev) => {
      const adding = !prev.includes(photoId);
      const next = adding ? [...prev, photoId] : prev.filter((id) => id !== photoId);
      localStorage.setItem(`pcr_favs_${slug}`, JSON.stringify(next));
      if (adding) trackMetric("FAVORITE", photoId);
      return next;
    });
  }

  async function handleDownload(photo: PhotoItem) {
    setDownloading(true);
    trackMetric("DOWNLOAD", photo.id);

    try {
      const res = await fetch(photo.webUrl);
      const blob = await res.blob();

      if (!applyWatermark) {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${slug}-${photo.id.slice(-6)}.jpg`;
        a.click();
        URL.revokeObjectURL(url);
        return;
      }

      const bitmap = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.drawImage(bitmap, 0, 0);
      bitmap.close();

      // Subtle darkroom corner badge
      const credit = `PHOTO CIRCLE RAIT  ·  ${photo.photographer.instagramHandle || photo.photographer.name}`;
      const fontSize = Math.max(18, Math.round(canvas.width * 0.018));
      const padX = Math.round(fontSize * 0.9);
      const padY = Math.round(fontSize * 0.55);
      ctx.font = `600 ${fontSize}px system-ui, -apple-system, sans-serif`;
      const textWidth = ctx.measureText(credit).width;
      const margin = Math.round(canvas.width * 0.025);
      const boxW = textWidth + padX * 2;
      const boxH = fontSize + padY * 2;
      const x = canvas.width - boxW - margin;
      const y = canvas.height - boxH - margin;

      ctx.fillStyle = "rgba(9, 9, 11, 0.65)";
      ctx.beginPath();
      ctx.roundRect(x, y, boxW, boxH, Math.round(fontSize * 0.45));
      ctx.fill();

      ctx.fillStyle = "rgba(255, 255, 255, 0.92)";
      ctx.textBaseline = "middle";
      ctx.fillText(credit, x + padX, y + boxH / 2);

      const watermarkedBlob: Blob | null = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", 0.92)
      );

      if (watermarkedBlob) {
        const url = URL.createObjectURL(watermarkedBlob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `${slug}-${photo.id.slice(-6)}-pcr.jpg`;
        a.click();
        URL.revokeObjectURL(url);
      }
    } finally {
      setDownloading(false);
    }
  }

  const filteredPhotos = photos.filter((p) => {
    if (activeTab === "all") return true;
    if (activeTab === "highlights") return p.isFeatured;
    if (activeTab === "favorites") return favorites.includes(p.id);
    return p.chapterId === activeTab;
  });

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100">
      <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-[#09090B]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <div>
            <h1 className="text-lg font-semibold sm:text-xl">{title}</h1>
            <p className="text-xs text-zinc-400">
              {dateLabel} · {location}
            </p>
          </div>
          <button
            onClick={() => setShowQr(true)}
            className="flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2 text-xs font-medium text-zinc-200 transition hover:border-zinc-600"
          >
            <QrCode className="h-4 w-4" />
            Share QR
          </button>
        </div>

        <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto px-4 pb-3 sm:px-6">
          {[
            { id: "all", label: `All (${photos.length})` },
            { id: "highlights", label: "Highlights" },
            ...chapters.map((c) => ({ id: c.id, label: c.name })),
            { id: "favorites", label: `Saved (${favorites.length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                activeTab === tab.id
                  ? "bg-zinc-100 text-zinc-950"
                  : "border border-zinc-800 bg-zinc-900/60 text-zinc-400 hover:text-zinc-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-3 py-6 sm:px-6">
        {filteredPhotos.length === 0 ? (
          <div className="py-20 text-center text-sm text-zinc-500">
            No frames in this tab yet.
          </div>
        ) : (
          <div className="columns-2 gap-3 space-y-3 sm:columns-3 sm:gap-4 sm:space-y-4">
            {filteredPhotos.map((photo) => {
              const isFav = favorites.includes(photo.id);
              return (
                <div
                  key={photo.id}
                  className="group relative break-inside-avoid overflow-hidden rounded-xl border border-zinc-800/70 bg-zinc-900"
                >
                  <img
                    src={photo.thumbUrl}
                    alt={`Shot by ${photo.photographer.name}`}
                    loading="lazy"
                    onClick={() => openLightbox(photo)}
                    className="w-full cursor-pointer object-cover transition duration-300 group-hover:scale-[1.02]"
                  />
                  {photo.isFeatured && (
                    <span className="absolute left-2.5 top-2.5 flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-medium text-amber-300 backdrop-blur-sm">
                      <Sparkles className="h-3 w-3" /> Pick
                    </span>
                  )}
                  <button
                    onClick={() => toggleFavorite(photo.id)}
                    className="absolute right-2.5 top-2.5 rounded-full bg-black/60 p-2 backdrop-blur-sm transition hover:bg-black/80"
                    aria-label="Save photo"
                  >
                    <Heart
                      className={`h-4 w-4 ${
                        isFav ? "fill-rose-500 text-rose-500" : "text-white"
                      }`}
                    />
                  </button>
                  <div className="flex items-center justify-between px-3 py-2 text-[11px] text-zinc-400">
                    <span className="truncate">
                      {photo.photographer.instagramHandle || photo.photographer.name}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {selectedPhoto && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4"
          onClick={() => setSelectedPhoto(null)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              onClick={() => setSelectedPhoto(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-black/70 p-2 text-zinc-200 hover:bg-black"
            >
              <X className="h-5 w-5" />
            </button>

            <img
              src={selectedPhoto.webUrl}
              alt="Full view"
              className="max-h-[68vh] w-full bg-black object-contain"
            />

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-zinc-800 px-5 py-4">
              <div className="space-y-1">
                <p className="text-sm font-medium text-zinc-100">
                  Shot by {selectedPhoto.photographer.name}{" "}
                  {selectedPhoto.photographer.instagramHandle && (
                    <span className="text-zinc-400">
                      ({selectedPhoto.photographer.instagramHandle})
                    </span>
                  )}
                </p>
                {selectedPhoto.exifJson && (
                  <p className="flex items-center gap-1.5 text-xs text-zinc-400">
                    <Camera className="h-3.5 w-3.5" />
                    {[
                      selectedPhoto.exifJson.camera,
                      selectedPhoto.exifJson.lens,
                      selectedPhoto.exifJson.iso && `ISO ${selectedPhoto.exifJson.iso}`,
                      selectedPhoto.exifJson.shutter,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <label className="flex cursor-pointer items-center gap-1.5 text-xs text-zinc-300">
                  <input
                    type="checkbox"
                    checked={applyWatermark}
                    onChange={(e) => setApplyWatermark(e.target.checked)}
                    className="rounded border-zinc-700 bg-zinc-900"
                  />
                  PCR Watermark
                </label>

                <button
                  onClick={() => handleDownload(selectedPhoto)}
                  disabled={downloading}
                  className="flex items-center gap-2 rounded-xl bg-zinc-100 px-4 py-2 text-xs font-semibold text-zinc-950 transition hover:bg-white disabled:opacity-60"
                >
                  {downloading ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Download className="h-4 w-4" />
                  )}
                  Download Frame
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showQr && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setShowQr(false)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-zinc-800 bg-zinc-950 p-6 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-lg font-semibold">{title}</h2>
            <p className="mt-1 text-xs text-zinc-400">Scan to open this event gallery</p>
            <div className="mt-4 overflow-hidden rounded-xl bg-white p-3">
              <img
                src={`/api/events/${slug}/qr`}
                alt="Event QR Code"
                className="mx-auto h-52 w-52"
              />
            </div>
            <div className="mt-4 flex gap-2">
              <a
                href={`/api/events/${slug}/qr`}
                download={`${slug}-qr.png`}
                className="flex-1 rounded-xl bg-zinc-100 py-2.5 text-xs font-semibold text-zinc-950"
              >
                Download QR PNG
              </a>
              <button
                onClick={() => setShowQr(false)}
                className="rounded-xl border border-zinc-800 px-4 py-2.5 text-xs text-zinc-300"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}