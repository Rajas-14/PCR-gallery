"use client";

import { useState } from "react";
import Link from "next/link";
import exifr from "exifr";
import { Upload, CheckCircle2, AlertCircle, Loader2, ArrowLeft, Trash2 } from "lucide-react";

type PhotoThumb = {
  id: string;
  thumbUrl: string;
  chapterId: string | null;
};

type EventOption = {
  id: string;
  slug: string;
  title: string;
  chapters: { id: string; name: string }[];
  photos: PhotoThumb[];
};

type UploadItem = {
  name: string;
  status: "queued" | "uploading" | "done" | "error";
  message?: string;
};

export default function BatchUploader({ events: initialEvents }: { events: EventOption[] }) {
  const [events, setEvents] = useState(initialEvents);
  const [selectedEventId, setSelectedEventId] = useState(initialEvents[0]?.id ?? "");
  const currentEvent = events.find((e) => e.id === selectedEventId);
  const [chapterId, setChapterId] = useState(currentEvent?.chapters[0]?.id ?? "");
  const [isFeatured, setIsFeatured] = useState(false);
  const [items, setItems] = useState<UploadItem[]>([]);
  const [busy, setBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  async function extractExif(file: File) {
    try {
      const data = await exifr.parse(file, [
        "Make",
        "Model",
        "LensModel",
        "ISO",
        "ExposureTime",
        "FNumber",
      ]);
      if (!data) return null;

      const exif: Record<string, string | number> = {};
      if (data.Model) {
        exif.camera =
          data.Make && !data.Model.includes(data.Make)
            ? `${data.Make} ${data.Model}`
            : data.Model;
      }
      if (data.LensModel) exif.lens = data.LensModel;
      if (data.ISO) exif.iso = data.ISO;
      if (data.FNumber) exif.aperture = `f/${data.FNumber}`;
      if (data.ExposureTime) {
        exif.shutter =
          data.ExposureTime < 1
            ? `1/${Math.round(1 / data.ExposureTime)}s`
            : `${data.ExposureTime}s`;
      }
      return Object.keys(exif).length > 0 ? exif : null;
    } catch {
      return null;
    }
  }

  async function loadPcrLogo(): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("Missing /pcr-logo.png in public folder"));
      img.src = "/pcr-logo.png";
    });
  }

  async function watermarkAndOptimize(file: File, logo: HTMLImageElement): Promise<File> {
    const MAX_BYTES = 8.5 * 1024 * 1024; // stay safely under Cloudinary's 10 MB limit
    const bitmap = await createImageBitmap(file);

    const MAX_EDGE = 3000;
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      bitmap.close();
      throw new Error("Could not initialize canvas");
    }

    // 1. Draw the photo
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    // 2. Compulsory bottom-right PCR logo stamp (scaled proportionally to image width)
    const logoWidth = Math.round(Math.max(110, width * 0.14));
    const logoHeight = Math.round((logo.height / logo.width) * logoWidth);
    const margin = Math.round(Math.max(18, width * 0.025));
    const x = width - logoWidth - margin;
    const y = height - logoHeight - margin;

    ctx.save();
    ctx.globalAlpha = 0.92;
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = Math.round(logoWidth * 0.08);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 2;
    ctx.drawImage(logo, x, y, logoWidth, logoHeight);
    ctx.restore();

    // 3. Export JPEG under Cloudinary's size cap
    let quality = 0.92;
    let blob: Blob | null = await new Promise((res) =>
      canvas.toBlob(res, "image/jpeg", quality)
    );

    if (blob && blob.size > MAX_BYTES) {
      quality = 0.82;
      blob = await new Promise((res) => canvas.toBlob(res, "image/jpeg", quality));
    }

    if (!blob) throw new Error("Failed to encode watermarked image");
    return new File([blob], file.name.replace(/\.\w+$/, ".jpg"), {
      type: "image/jpeg",
    });
  }

  async function handleFiles(fileList: FileList | null) {
    if (!fileList || !currentEvent) return;
    const files = Array.from(fileList).filter((f) => f.type.startsWith("image/"));
    if (files.length === 0) return;

    setBusy(true);
    setItems(files.map((f) => ({ name: f.name, status: "queued" })));

    let logo: HTMLImageElement;
    try {
      logo = await loadPcrLogo();
    } catch (err) {
      setItems(
        files.map((f) => ({
          name: f.name,
          status: "error",
          message: err instanceof Error ? err.message : "Logo load failed",
        }))
      );
      setBusy(false);
      return;
    }

    const signRes = await fetch("/api/upload/sign", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventSlug: currentEvent.slug }),
    });

    if (!signRes.ok) {
      setItems(files.map((f) => ({ name: f.name, status: "error", message: "Sign failed" })));
      setBusy(false);
      return;
    }

    const { timestamp, signature, folder, cloudName, apiKey } = await signRes.json();

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setItems((prev) =>
        prev.map((it, idx) =>
          idx === i
            ? { ...it, status: "uploading", message: "Watermarking & uploading..." }
            : it
        )
      );

      try {
        const exifJson = await extractExif(file);
        const uploadFile = await watermarkAndOptimize(file, logo);

        const formData = new FormData();
        formData.append("file", uploadFile);
        formData.append("api_key", apiKey);
        formData.append("timestamp", String(timestamp));
        formData.append("signature", signature);
        formData.append("folder", folder);

        const cloudRes = await fetch(
          `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
          { method: "POST", body: formData }
        );

        if (!cloudRes.ok) {
          const errData = await cloudRes.json().catch(() => null);
          throw new Error(errData?.error?.message || `Cloudinary error (${cloudRes.status})`);
        }
        const uploaded = await cloudRes.json();

        const saveRes = await fetch("/api/photos", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            eventId: currentEvent.id,
            chapterId: chapterId || null,
            publicId: uploaded.public_id,
            width: uploaded.width,
            height: uploaded.height,
            isFeatured,
            exifJson,
          }),
        });

        if (!saveRes.ok) throw new Error("DB save failed");
        const { photo } = await saveRes.json();

        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === currentEvent.id
              ? {
                  ...ev,
                  photos: [
                    { id: photo.id, thumbUrl: photo.thumbUrl, chapterId: photo.chapterId },
                    ...ev.photos,
                  ],
                }
              : ev
          )
        );

        setItems((prev) =>
          prev.map((it, idx) =>
            idx === i
              ? {
                  ...it,
                  status: "done",
                  message: exifJson?.camera ? `${exifJson.camera} · Logo stamped` : "Logo stamped",
                }
              : it
          )
        );
      } catch (err) {
        setItems((prev) =>
          prev.map((it, idx) =>
            idx === i
              ? { ...it, status: "error", message: err instanceof Error ? err.message : "Failed" }
              : it
          )
        );
      }
    }

    setBusy(false);
  }

  async function handleDelete(photoId: string) {
    if (!currentEvent) return;
    if (!window.confirm("Delete this photo from the gallery and Cloudinary?")) return;

    setDeletingId(photoId);
    try {
      const res = await fetch(`/api/photos/${photoId}`, { method: "DELETE" });
      if (res.ok) {
        setEvents((prev) =>
          prev.map((ev) =>
            ev.id === currentEvent.id
              ? { ...ev, photos: ev.photos.filter((p) => p.id !== photoId) }
              : ev
          )
        );
      }
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-center justify-between">
        <Link href="/admin" className="flex items-center gap-1.5 text-xs text-zinc-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" /> Back to Dashboard
        </Link>
        {currentEvent && (
          <Link
            href={`/e/${currentEvent.slug}`}
            className="text-xs font-medium text-zinc-300 underline underline-offset-4 hover:text-white"
          >
            View Live Gallery →
          </Link>
        )}
      </div>

      <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6 space-y-5">
        <div>
          <p className="text-xs uppercase tracking-widest text-zinc-500">PCR Uploader</p>
          <h1 className="mt-1 text-2xl font-semibold">Batch Upload Event Frames</h1>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Event</label>
            <select
              value={selectedEventId}
              onChange={(e) => {
                const nextId = e.target.value;
                setSelectedEventId(nextId);
                const ev = events.find((x) => x.id === nextId);
                setChapterId(ev?.chapters[0]?.id ?? "");
              }}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
            >
              {events.map((ev) => (
                <option key={ev.id} value={ev.id}>
                  {ev.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">Chapter</label>
            <select
              value={chapterId}
              onChange={(e) => setChapterId(e.target.value)}
              className="w-full rounded-xl border border-zinc-800 bg-zinc-900 px-3 py-2.5 text-sm text-white"
            >
              <option value="">Uncategorized</option>
              {currentEvent?.chapters.map((ch) => (
                <option key={ch.id} value={ch.id}>
                  {ch.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={isFeatured}
            onChange={(e) => setIsFeatured(e.target.checked)}
            className="rounded border-zinc-700 bg-zinc-900"
          />
          Mark uploaded batch as Highlights / Top Picks
        </label>

        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-800 bg-zinc-900/40 px-6 py-10 text-center transition hover:border-zinc-600">
          <Upload className="h-7 w-7 text-zinc-400" />
          <p className="mt-3 text-sm font-medium text-zinc-200">
            {busy ? "Watermarking & uploading batch..." : "Click to select event photos (JPEG, PNG, WebP)"}
          </p>
          <p className="mt-1 text-xs text-zinc-500">
            PCR logo auto-stamped bottom right · EXIF preserved · Auto-optimized under 10 MB
          </p>
          <input
            type="file"
            multiple
            accept="image/*"
            disabled={busy}
            onChange={(e) => handleFiles(e.target.files)}
            className="hidden"
          />
        </label>

        {items.length > 0 && (
          <div className="space-y-2 pt-2">
            {items.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-zinc-900/50 px-3.5 py-2.5 text-xs"
              >
                <span className="truncate pr-3 text-zinc-200">{item.name}</span>
                <span className="flex shrink-0 items-center gap-1.5 text-zinc-400">
                  {item.status === "uploading" && <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-300" />}
                  {item.status === "done" && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />}
                  {item.status === "error" && <AlertCircle className="h-3.5 w-3.5 text-red-400" />}
                  {item.message || item.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {currentEvent && (
        <div className="rounded-2xl border border-zinc-800 bg-zinc-950 p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-zinc-200">
              Uploaded Frames ({currentEvent.photos.length})
            </h2>
            <span className="text-xs text-zinc-500">Click trash icon to remove</span>
          </div>

          {currentEvent.photos.length === 0 ? (
            <p className="py-6 text-center text-xs text-zinc-500">No photos in this event yet.</p>
          ) : (
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
              {currentEvent.photos.map((photo) => (
                <div
                  key={photo.id}
                  className="group relative aspect-square overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900"
                >
                  <img
                    src={photo.thumbUrl}
                    alt="Event frame"
                    className="h-full w-full object-cover"
                  />
                  <button
                    onClick={() => handleDelete(photo.id)}
                    disabled={deletingId === photo.id}
                    className="absolute right-1.5 top-1.5 rounded-lg bg-black/75 p-1.5 text-zinc-200 opacity-90 transition hover:bg-red-600 hover:text-white disabled:opacity-50"
                    title="Delete photo"
                  >
                    {deletingId === photo.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}