// A drawing in the sheet: the image on a white card (drawings are made for white paper, also in dark
// mode), then "איור N: caption" underneath, like sumfigure in the PDF. Tap opens it full size to zoom.
import Link from "next/link";
import { Md } from "./Md";

export function FigureView({ id, caption, number, source }: { id: string; caption: string; number?: string; source?: { label: string; href?: string } }) {
  const src = `/api/fig/${encodeURIComponent(id)}`;
  return (
    <figure className="rounded-xl bg-card p-3 ring-1 ring-line">
      <a href={src} target="_blank" rel="noopener" className="block overflow-hidden rounded-lg bg-white p-2" aria-label="הגדלת האיור">
        {/* eslint-disable-next-line @next/next/no-img-element -- served by our own route, already sized */}
        <img src={src} alt={caption} loading="lazy" decoding="async" className="mx-auto block h-auto max-h-[70vh] w-auto max-w-full" />
      </a>
      <figcaption className="mt-2 text-[14.5px] leading-relaxed">
        <span className="font-bold">איור{number ? ` ${number}` : ""}:</span> <Md className="!inline [&>p]:inline">{caption}</Md>
      </figcaption>
      {source && (
        <div className="mt-1 text-[12.5px] text-muted">
          {source.href ? (
            <Link href={source.href} className="underline">
              {source.label}
            </Link>
          ) : (
            source.label
          )}
        </div>
      )}
    </figure>
  );
}
