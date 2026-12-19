"use client";

import { useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import { galleryLabel, type GalleryOption } from "@/lib/gallery-option";
import { kindOf, MAX_FILES_PER_BATCH, MAX_UPLOAD_BYTES, type CompleteRequest, type SignedFile } from "@/lib/upload-rules";
import { addYoutube, createGallery } from "@/app/[lang]/socis/actions";

type Props = {
  galleries: GalleryOption[];
  /** The most recently created gallery, chosen unless the URL names another one. */
  latestId: string;
  isAdmin: boolean;
  dict: Dictionary;
};
type Variants = { width: number; height: number; durationSeconds: number | null; thumb: Blob; display: Blob; lqip: string };

/** Safari cannot encode WebP from a canvas; it silently returns PNG. */
const variantType = (() => {
  if (typeof document === "undefined") return "image/webp" as const;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  return canvas.toDataURL("image/webp").startsWith("data:image/webp") ? ("image/webp" as const) : ("image/jpeg" as const);
})();

function resize(source: CanvasImageSource, width: number, height: number, target: number) {
  const scale = Math.min(1, target / width);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

const toBlob = (canvas: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("encode"))), variantType, quality));

async function variantsFrom(source: CanvasImageSource, width: number, height: number, durationSeconds: number | null): Promise<Variants> {
  return {
    width,
    height,
    durationSeconds,
    thumb: await toBlob(resize(source, width, height, 480), 0.6),
    display: await toBlob(resize(source, width, height, 1600), 0.8),
    lqip: resize(source, width, height, 24).toDataURL(variantType, 0.5),
  };
}

async function photoVariants(file: File) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    return await variantsFrom(bitmap, bitmap.width, bitmap.height, null);
  } finally {
    bitmap.close();
  }
}

async function videoVariants(file: File) {
  const video = document.createElement("video");
  video.muted = true;
  video.preload = "auto";
  video.src = URL.createObjectURL(file);
  try {
    await new Promise((resolve, reject) => { video.onloadeddata = resolve; video.onerror = reject; });
    video.currentTime = Math.min(1, video.duration / 2);
    await new Promise((resolve) => { video.onseeked = resolve; });
    return await variantsFrom(video, video.videoWidth, video.videoHeight, video.duration);
  } finally {
    URL.revokeObjectURL(video.src);
  }
}

function put(url: string, body: Blob, type: string, onProgress?: (share: number) => void) {
  return new Promise<void>((resolve, reject) => {
    const request = new XMLHttpRequest();
    request.open("PUT", url);
    request.setRequestHeader("content-type", type);
    request.upload.onprogress = (e) => onProgress?.(e.loaded / e.total);
    request.onload = () => (request.status < 300 ? resolve() : reject(new Error(String(request.status))));
    request.onerror = () => reject(new Error("network"));
    request.send(body);
  });
}

/** A gallery picked by hand is kept in the URL (?galeria=…), so a reload keeps it. */
const GALLERY_PARAM = "galeria";

function NewGallery({ isAdmin, dict, onCreated, onCancel }: { isAdmin: boolean; dict: Dictionary; onCreated: (g: GalleryOption) => void; onCancel: () => void }) {
  const t = dict.members;
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<GalleryOption["category"]>("year");
  const [year, setYear] = useState(new Date().getFullYear());
  const [state, setState] = useState<"idle" | "busy" | "error">("idle");

  async function create() {
    setState("busy");
    const created = await createGallery({ title, year, category }).catch(() => null);
    if (created) onCreated(created);
    else setState("error");
  }

  return (
    <fieldset className="new-gallery">
      <legend>{t.newGallery}</legend>
      <div className="field">
        <label htmlFor="ng-title">{t.eventTitle}</label>
        <input id="ng-title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </div>
      {isAdmin && (
        <div className="field">
          <label htmlFor="ng-category">{t.eventCategory}</label>
          <select id="ng-category" value={category} onChange={(e) => setCategory(e.target.value as GalleryOption["category"])}>
            <option value="year">{t.eventYear}</option>
            <option value="historiques">{dict.galleries.historic}</option>
            <option value="tecnica">{dict.galleries.technical}</option>
          </select>
        </div>
      )}
      {category === "year" && (
        <div className="field">
          <label htmlFor="ng-year">{t.eventYear}</label>
          <input id="ng-year" type="number" min={1985} max={2100} value={year} onChange={(e) => setYear(Number(e.target.value))} />
        </div>
      )}
      {state === "error" && <p className="notice" data-tone="error" role="alert">{t.createError}</p>}
      <div className="row-actions">
        <button className="btn solid" type="button" onClick={create} disabled={state === "busy" || !title.trim()}>{t.create}</button>
        <button className="btn" type="button" onClick={onCancel}>{t.cancel}</button>
      </div>
    </fieldset>
  );
}

export function UploadForm({ galleries: initial, latestId, isAdmin, dict }: Props) {
  const t = dict.members;
  const router = useRouter();
  const searchParams = useSearchParams();
  const [galleries, setGalleries] = useState(initial);
  const [eventId, setEventId] = useState(() => {
    const fromUrl = searchParams.get(GALLERY_PARAM);
    return initial.find((g) => g.id === fromUrl)?.id ?? latestId;
  });
  const [creating, setCreating] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  /** Bytes sent per file; drives the single progress bar. */
  const [sent, setSent] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [over, setOver] = useState(false);
  const [link, setLink] = useState("");
  const [clipMessage, setClipMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function choose(id: string) {
    setEventId(id);
    const url = new URL(window.location.href);
    url.searchParams.set(GALLERY_PARAM, id);
    window.history.replaceState(null, "", url);
  }

  function accept(list: FileList | null) {
    setFiles([...(list ?? [])].filter((file) => kindOf(file.name) && file.size <= MAX_UPLOAD_BYTES).slice(0, MAX_FILES_PER_BATCH));
    setSent([]);
    setMessage(null);
  }

  function report(index: number, bytes: number) {
    setSent((list) => {
      const next = [...list];
      next[index] = bytes;
      return next;
    });
  }

  async function upload() {
    setBusy(true);
    setMessage(null);
    setSent([]);
    const failed: File[] = [];
    const done: CompleteRequest["items"] = [];
    const response = await fetch("/api/upload/sign", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eventId, variantType, files: files.map(({ name, type, size }) => ({ name, type, size })) }),
    }).catch(() => null);
    const signed = response?.ok ? ((await response.json()) as SignedFile[]) : null;

    for (const [index, file] of files.entries()) {
      if (!signed) { failed.push(file); continue; }
      try {
        const variants = kindOf(file.name) === "video" ? await videoVariants(file) : await photoVariants(file);
        const { id, urls } = signed[index];
        await Promise.all([
          put(urls.thumb, variants.thumb, variantType),
          put(urls.display, variants.display, variantType),
          put(urls.original, file, file.type || "application/octet-stream", (share) => report(index, share * file.size)),
        ]);
        const { thumb, display, ...meta } = variants;
        done.push({ id, name: file.name, bytes: file.size, takenAt: new Date(file.lastModified).toISOString(), ...meta });
      } catch {
        failed.push(file);
      }
      report(index, file.size);
    }

    const saved = done.length > 0 && (await fetch("/api/upload/complete", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ eventId, items: done } satisfies CompleteRequest),
    }).then((r) => r.ok, () => false));
    const left = saved ? failed : files;
    if (left.length > 0) setMessage({ ok: false, text: format(t.failed, { name: left.map((file) => file.name).join(", ") }) });
    else if (done.length === 1) setMessage({ ok: true, text: isAdmin ? t.doneAdminOne : t.doneOne });
    else setMessage({ ok: true, text: format(isAdmin ? t.doneAdmin : t.done, { n: done.length }) });
    // Uploaded files leave the queue; only the ones that failed stay, ready to retry.
    setFiles(left);
    setSent([]);
    setBusy(false);
    if (input.current) input.current.value = "";
    if (saved) router.refresh();
  }

  async function addClip() {
    setBusy(true);
    const result = await addYoutube(eventId, link).catch(() => "invalid" as const);
    setClipMessage({
      ok: result !== "invalid",
      text: { added: t.youtubeAdded, pending: t.youtubePending, invalid: t.youtubeInvalid }[result],
    });
    if (result !== "invalid") setLink("");
    setBusy(false);
  }

  const total = files.reduce((sum, file) => sum + file.size, 0);
  const percent = total ? Math.round((sent.reduce((sum, bytes) => sum + (bytes ?? 0), 0) / total) * 100) : 0;
  const finished = sent.filter((bytes, index) => bytes === files[index]?.size).length;
  let uploadLabel = t.uploadTitle;
  if (files.length === 1) uploadLabel = t.uploadButtonOne;
  else if (files.length > 1) uploadLabel = format(t.uploadButton, { n: files.length });
  const canAddClip = !busy && eventId !== "" && link.trim() !== "";

  return (
    <form className="form" onSubmit={(e) => { e.preventDefault(); upload(); }}>
      <div className="field">
        <label htmlFor="event">{t.chooseEvent}</label>
        <div className="row-actions">
          <select id="event" value={eventId} onChange={(e) => choose(e.target.value)} disabled={busy} required>
            <option value="" disabled>{t.chooseEventPlaceholder}</option>
            {galleries.map((g) => <option key={g.id} value={g.id}>{galleryLabel(g, dict.galleries)}</option>)}
          </select>
          {!creating && <button className="btn" type="button" onClick={() => setCreating(true)} disabled={busy}>+ {t.newGallery}</button>}
        </div>
      </div>
      {creating && (
        <NewGallery
          isAdmin={isAdmin}
          dict={dict}
          onCancel={() => setCreating(false)}
          onCreated={(g) => {
            setGalleries((list) => (list.some((item) => item.id === g.id) ? list : [g, ...list]));
            choose(g.id);
            setCreating(false);
          }}
        />
      )}
      <div className="field">
        <span id="files-label" className="field-label">{t.chooseFiles}</span>
        <label
          className="dropzone"
          data-over={over}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); if (!busy) accept(e.dataTransfer.files); }}
        >
          <input ref={input} type="file" multiple accept="image/*,video/*" aria-labelledby="files-label" className="visually-hidden" onChange={(e) => accept(e.target.files)} disabled={busy} />
          {t.dropHint}
        </label>
      </div>
      {files.length > 0 && !busy && (
        <ul className="file-list">
          {files.map((file) => <li key={file.name}>{file.name}</li>)}
        </ul>
      )}
      {busy && (
        <div className="upload-progress" role="status">
          <span>{format(t.progress, { done: finished, total: files.length, percent })}</span>
          <progress max={100} value={percent} aria-label={t.uploadTitle} />
        </div>
      )}
      {message && <p className="notice" data-tone={message.ok ? "ok" : "error"} role="status">{message.text}</p>}
      <div>
        <button className="btn solid" type="submit" disabled={busy || files.length === 0 || !eventId}>
          {uploadLabel}
        </button>
      </div>
      <div className="field">
        <label htmlFor="youtube">{t.youtubeLabel}</label>
        <div className="row-actions">
          <input id="youtube" type="url" inputMode="url" placeholder="https://youtu.be/…" value={link} onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); if (canAddClip) addClip(); } }} disabled={busy} />
          <button className="btn" type="button" onClick={addClip} disabled={!canAddClip}>{t.youtubeAdd}</button>
        </div>
        {clipMessage && <p className="notice" data-tone={clipMessage.ok ? "ok" : "error"} role="status" style={{ marginTop: 10 }}>{clipMessage.text}</p>}
      </div>
    </form>
  );
}
