"use client";

import Image from "next/image";
import { useState, type MouseEvent } from "react";
import { formatTimelineTime, wasEdited } from "@/lib/timeline/date";
import type { TimelineImage } from "@/lib/timeline/types";

export { formatTimelineTime, wasEdited };

const URL_RE = /(https?:\/\/[^\s]+)/g;

export function TextWithLinks({ text }: { text: string }) {
  if (!text) return null;
  return (
    <p className="post-text">
      {text.split(URL_RE).map((part, index) =>
        /^https?:\/\//.test(part) ? (
          <a key={`${part}-${index}`} href={part} target="_blank" rel="noopener noreferrer">
            {part}
          </a>
        ) : (
          part
        ),
      )}
    </p>
  );
}

export function ImageGrid({
  images,
  compact = false,
}: {
  images: TimelineImage[];
  compact?: boolean;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  if (!images.length) return null;
  return (
    <>
      <div
        className={`image-grid image-grid-${Math.min(images.length, 4)}${compact ? " compact" : ""}`}
      >
        {images.map((image, index) => (
          <button
            className="image-tile"
            type="button"
            key={image.id}
            onClick={() => setSelected(index)}
            aria-label={`查看第 ${index + 1} 张图片`}
          >
            <Image
              src={image.signedUrl}
              alt=""
              width={image.width}
              height={image.height}
              sizes={compact ? "240px" : "(max-width: 760px) 100vw, 680px"}
              unoptimized
            />
          </button>
        ))}
      </div>
      {selected !== null && (
        <div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label="图片预览"
          onClick={() => setSelected(null)}
        >
          <button
            className="lightbox-close"
            type="button"
            onClick={() => setSelected(null)}
            aria-label="关闭预览"
          >
            ×
          </button>
          {images.length > 1 && (
            <button
              className="lightbox-arrow left"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setSelected((selected - 1 + images.length) % images.length);
              }}
              aria-label="上一张"
            >
              ‹
            </button>
          )}
          <Image
            className="lightbox-image"
            src={images[selected].signedUrl}
            alt=""
            width={images[selected].width}
            height={images[selected].height}
            sizes="100vw"
            unoptimized
            onClick={(event: MouseEvent<HTMLImageElement>) => event.stopPropagation()}
          />
          {images.length > 1 && (
            <button
              className="lightbox-arrow right"
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                setSelected((selected + 1) % images.length);
              }}
              aria-label="下一张"
            >
              ›
            </button>
          )}
        </div>
      )}
    </>
  );
}
