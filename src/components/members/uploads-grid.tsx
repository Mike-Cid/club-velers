"use client";

import type { Dictionary } from "@/i18n/dictionaries";
import type { GalleryItem, YoutubeClip } from "@/lib/galleries";
import { GalleryViewer } from "@/components/gallery-viewer";
import { ConfirmButton } from "@/components/members/confirm-button";
import { deleteMedia, deleteYoutube, unpublishMedia, unpublishYoutube } from "@/app/[lang]/socis/actions";

type Props = {
  items: GalleryItem[];
  youtube: YoutubeClip[];
  title: string;
  /** "media:<id>" / "youtube:<rowId>" keys the member may unpublish (their own, or anything for admins). */
  unpublishable: string[];
  canDelete: boolean;
  dict: Dictionary;
};

/** The gallery viewer with unpublish and, for admins, delete buttons on the open photo or clip. */
export function UploadsGrid({ items, youtube, title, unpublishable, canDelete, dict }: Props) {
  const t = dict.members;
  return (
    <GalleryViewer
      items={items}
      youtube={youtube}
      title={title}
      t={dict.viewer}
      tg={dict.galleries}
      actions={(target, close) => {
        const isMedia = target.kind === "media";
        return (
          <>
            {unpublishable.includes(`${target.kind}:${target.id}`) && (
              <ConfirmButton
                label={t.unpublish}
                confirmLabel={t.confirmUnpublish}
                onConfirm={() => (isMedia ? unpublishMedia(target.id) : unpublishYoutube(target.id))}
              />
            )}
            {canDelete && (
              <ConfirmButton
                label={t.delete}
                confirmLabel={t.confirmDelete}
                onConfirm={() => (isMedia ? deleteMedia(target.id) : deleteYoutube(target.id)).then(close)}
              />
            )}
          </>
        );
      }}
    />
  );
}
