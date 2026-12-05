import { ExhibitCard } from "@/components/exhibits/ExhibitView";
import type { LiveExhibit as Ex } from "@/lib/live/types";

export function LiveExhibit({ ex }: { ex: Pick<Ex, "id" | "title" | "table" | "image"> }) {
  if (ex.table) return <ExhibitCard exhibit={{ id: ex.id, title: ex.title, kind: "table", ...ex.table }} />;
  return (
    <figure className="panel">
      <figcaption className="mb-2 font-semibold">{ex.title}</figcaption>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={ex.image} alt={ex.title} className="w-full" />
    </figure>
  );
}
