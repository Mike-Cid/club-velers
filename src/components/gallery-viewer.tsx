"use client";

import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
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

/** Progressive image: blurred placeholder → thumb (cached) → display variant. */
function Stage({ entry, title, t }: { entry: Entry; title: string; t: Dictionary["viewer"] }) {
  const [loaded, setLoaded] = useState(false);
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
  return (
    <>
      <img className="lq" src={entry.thumb} alt="" aria-hidden="true" style={{ backgroundImage: `url(${entry.lqip})`, backgroundSize: "contain", backgroundRepeat: "no-repeat", backgroundPosition: "center" }} />
      <img className={`hi${loaded ? " loaded" : ""}`} src={entry.display} alt={title} width={entry.width} height={entry.height} onLoad={() => setLoaded(true)} decoding="async" />
    </>
  );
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
      <div className="justified">
        {entries.map((entry, i) => {
          // Tiles stay between 3:4 and 2:1, so a vertical shot is never a sliver beside a landscape one; the viewer shows it whole.
          const ratio = Math.min(Math.max(entry.source === "youtube" ? 16 / 9 : entry.width / entry.height, 3 / 4), 2);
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
            {actions && target && <div className="viewer-actions-row">{actions(target, close)}</div>}
          </div>
        )}
      </dialog>
    </>
  );
}
