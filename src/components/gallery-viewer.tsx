"use client";

import { type PointerEvent as ReactPointerEvent, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { Dictionary } from "@/i18n/dictionaries";
import { format } from "@/i18n/format";
import type { GalleryItem, YoutubeClip } from "@/lib/galleries";
import { youtubeThumb } from "@/lib/media";

type Entry = (GalleryItem & { source: "r2" }) | (YoutubeClip & { source: "youtube" });
/** What the action buttons act on: an uploaded file or a YouTube clip added from the members area. */
export type ActionTarget = { kind: "media" | "youtube"; id: string };
type Props = {
  items: GalleryItem[];
  youtube: YoutubeClip[];
  title: string;
  t: Dictionary["viewer"];
  tg: Dictionary["galleries"];
  /** Members area: buttons for the open photo (unpublish, delete). */
  actions?: (target: ActionTarget, close: () => void) => ReactNode;
};

function PlayBadge({ label }: { label: string }) {
  return (
    <span className="play">
      <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
      {label}
    </span>
  );
}

const ZOOM = 2.5;
const DOUBLE_TAP_MS = 300;

/** Keeps the zoomed photo covering the stage: it can move until an edge of the picture shows, no further. */
function clampPan(img: HTMLImageElement, x: number, y: number) {
  // The element fills the stage and object-fit: contain letterboxes the picture inside it.
  const fit = Math.min(img.offsetWidth / img.naturalWidth, img.offsetHeight / img.naturalHeight);
  const maxX = Math.max(0, (img.naturalWidth * fit * ZOOM - img.offsetWidth) / 2);
  const maxY = Math.max(0, (img.naturalHeight * fit * ZOOM - img.offsetHeight) / 2);
  return { x: Math.max(-maxX, Math.min(maxX, x)), y: Math.max(-maxY, Math.min(maxY, y)) };
}

/** A double click or double tap zooms in on that point, dragging moves around, and another double zooms out. */
function ZoomablePhoto({ entry, title }: { entry: GalleryItem; title: string }) {
  const [loaded, setLoaded] = useState(false);
  const [pan, setPan] = useState<{ x: number; y: number } | null>(null); // null while not zoomed
  const [dragging, setDragging] = useState(false);
  const gesture = useRef({ startX: 0, startY: 0, panX: 0, panY: 0, lastTap: 0 });

  function down(e: ReactPointerEvent<HTMLImageElement>) {
    Object.assign(gesture.current, { startX: e.clientX, startY: e.clientY, panX: pan?.x ?? 0, panY: pan?.y ?? 0 });
    if (!pan) return; // Not zoomed: the stage's swipe takes the gesture.
    e.stopPropagation();
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
  }

  function move(e: ReactPointerEvent<HTMLImageElement>) {
    if (!dragging) return;
    const g = gesture.current;
    setPan(clampPan(e.currentTarget, g.panX + e.clientX - g.startX, g.panY + e.clientY - g.startY));
  }

  function up(e: ReactPointerEvent<HTMLImageElement>) {
    const g = gesture.current;
    if (pan) e.stopPropagation();
    setDragging(false);
    if (Math.hypot(e.clientX - g.startX, e.clientY - g.startY) > 10) return; // a drag, not a tap
    if (e.timeStamp - g.lastTap > DOUBLE_TAP_MS) {
      g.lastTap = e.timeStamp;
      return;
    }
    g.lastTap = 0;
    if (pan) {
      setPan(null);
      return;
    }
    // Zoom around the tapped point: it stays under the finger or cursor.
    const box = e.currentTarget.getBoundingClientRect();
    const dx = e.clientX - box.left - box.width / 2;
    const dy = e.clientY - box.top - box.height / 2;
    setPan(clampPan(e.currentTarget, dx * (1 - ZOOM), dy * (1 - ZOOM)));
  }

  return (
    <>
      <img className="lq" src={entry.thumb} alt="" aria-hidden="true" style={{ backgroundImage: `url(${entry.lqip})`, backgroundSize: "contain", backgroundRepeat: "no-repeat", backgroundPosition: "center" }} />
      <img
        className={`hi${loaded ? " loaded" : ""}${pan ? " zoomed" : ""}${dragging ? " panning" : ""}`}
        style={pan ? { transform: `translate(${pan.x}px, ${pan.y}px) scale(${ZOOM})` } : undefined}
        src={entry.display}
        alt={title}
        width={entry.width}
        height={entry.height}
        onLoad={() => setLoaded(true)}
        decoding="async"
        draggable={false}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => setDragging(false)}
      />
    </>
  );
}

/** Progressive image: blurred placeholder → thumb (cached) → display variant. */
function Stage({ entry, title, t }: { entry: Entry; title: string; t: Dictionary["viewer"] }) {
  if (entry.source === "youtube") {
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${entry.id}?autoplay=1&rel=0`}
        title={title}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
      />
    );
  }
  if (entry.kind === "video") {
    return <video src={entry.video ?? undefined} poster={entry.display} controls autoPlay playsInline preload="none" aria-label={t.play} />;
  }
  return <ZoomablePhoto entry={entry} title={title} />;
}

/** The members' buttons under the open item. `close` arrives as a prop so it is only ever called from their handlers, not while rendering. */
function ActionsRow({ render, target, close }: { render: NonNullable<Props["actions"]>; target: ActionTarget; close: () => void }) {
  return <div className="viewer-actions-row">{render(target, close)}</div>;
}

export function GalleryViewer({ items, youtube, title, t, tg, actions }: Props) {
  const entries: Entry[] = [...items.map((item) => ({ ...item, source: "r2" as const })), ...youtube.map((clip) => ({ ...clip, source: "youtube" as const }))];
  const dialog = useRef<HTMLDialogElement>(null);
  const [index, setIndex] = useState<number | null>(null);
  const swipeStart = useRef<number | null>(null);

  const open = (i: number) => { setIndex(i); dialog.current?.showModal(); };
  const close = () => dialog.current?.close();
  const go = useCallback((step: number) => setIndex((i) => (i === null ? i : (i + step + entries.length) % entries.length)), [entries.length]);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    // Warm the next photo so moving forward feels instant.
    const next = entries[(index + 1) % entries.length];
    if (next?.source === "r2" && next.kind === "photo") new Image().src = next.display;
    return () => window.removeEventListener("keydown", onKey);
  }, [index, entries, go]);

  const current = index === null ? null : entries[index];
  let target: ActionTarget | null = null;
  if (current?.source === "r2") target = { kind: "media", id: current.id };
  else if (current?.rowId) target = { kind: "youtube", id: current.rowId };

  return (
    <>
      <div className="media-columns">
        {entries.map((entry, i) => {
          const ratio = entry.source === "youtube" ? 16 / 9 : entry.width / entry.height;
          const thumb = entry.source === "youtube" ? youtubeThumb(entry.id) : entry.thumb;
          const isVideo = entry.source === "youtube" || entry.kind === "video";
          return (
            <button
              key={entry.source === "youtube" ? `yt-${entry.id}` : entry.id}
              className="thumb"
              style={{ ["--ar" as string]: ratio.toFixed(3), backgroundImage: entry.source === "r2" ? `url(${entry.lqip})` : undefined }}
              onClick={() => open(i)}
              aria-label={`${title} · ${format(t.counter, { i: i + 1, n: entries.length })}`}
            >
              <img src={thumb} alt="" loading="lazy" decoding="async" onLoad={(e) => e.currentTarget.classList.add("loaded")} ref={(img) => { if (img?.complete) img.classList.add("loaded"); }} />
              {isVideo && <PlayBadge label={tg.video.replace("1 ", "")} />}
              {entry.badge && <span className="thumb-badge">{entry.badge}</span>}
            </button>
          );
        })}
      </div>

      <dialog ref={dialog} className="viewer" aria-label={t.label} onClose={() => setIndex(null)}>
        {current && index !== null && (
          <div className="viewer-body">
            <div className="viewer-bar">
              <strong className="viewer-title">{title}</strong>
              <div className="viewer-actions">
                {current.source === "r2" && (
                  <a className="btn solid" href={current.original} download>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M12 3v12m0 0 5-5m-5 5-5-5M4 21h16" /></svg>
                    <span className="btn-label">{t.download}</span>
                  </a>
                )}
                <button className="icon-btn" onClick={close} aria-label={t.close} autoFocus>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
                </button>
              </div>
            </div>
            <div
              className="viewer-stage"
              onPointerDown={(e) => { swipeStart.current = e.clientX; }}
              onPointerUp={(e) => {
                if (swipeStart.current === null) return;
                const dx = e.clientX - swipeStart.current;
                swipeStart.current = null;
                if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
              }}
            >
              <Stage key={index} entry={current} title={title} t={t} />
              {entries.length > 1 && (
                <>
                  <button className="icon-btn viewer-nav prev" onClick={() => go(-1)} aria-label={t.previous}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
                  </button>
                  <button className="icon-btn viewer-nav next" onClick={() => go(1)} aria-label={t.next}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
                  </button>
                </>
              )}
            </div>
            <div className="viewer-foot">
              <span>{format(t.counter, { i: index + 1, n: entries.length })}</span>
              {current.caption && <span>{current.caption}</span>}
              {current.uploaderName && <span>{format(tg.uploadedBy, { name: current.uploaderName })}</span>}
              {current.badge && <b>{current.badge}</b>}
            </div>
            {actions && target && <ActionsRow render={actions} target={target} close={close} />}
          </div>
        )}
      </dialog>
    </>
  );
}
