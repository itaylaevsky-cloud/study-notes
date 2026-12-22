// A drawing in the sheet: the image on a white card (drawings are made for white paper, also in dark
// mode), then "איור N: caption" underneath, like sumfigure in the PDF. Tap opens it full size to zoom.
import Link from "next/link";
import { MdInline } from "./Md";
import { ZoomImage } from "./ZoomImage";

export function FigureView({ id, caption, number, source }: { id: string; caption: string; number?: string; source?: { label: string; href?: string } }) {
  const src = `/api/fig/${encodeURIComponent(id)}`;
  return (
    <figure className="sheet-fig rounded-xl bg-card p-3 ring-1 ring-line">
      <ZoomImage src={src} alt={caption} label="הגדלת האיור" lazy buttonClassName="block w-full overflow-hidden rounded-lg bg-white p-2" className="mx-auto block h-auto max-h-[70vh] w-auto max-w-full" />
      <figcaption className="mt-2 text-[14.5px] leading-relaxed">
        <span className="font-bold">איור{number ? ` ${number}` : ""}:</span> <MdInline>{caption}</MdInline>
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
