import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/Icon";
import { ExportCards } from "./ExportCards";

// Maintenance: tools for working on the site's content. Only exists on the dev server; the live site returns 404.
export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return (
    <div className="max-w-4xl mx-auto px-6 py-10 flex flex-col gap-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Maintenance</h1>
        <p className="text-muted text-sm mt-1">Tools that only appear while you run the dev server. Changes are written into the project; commit them to ship.</p>
      </div>
      <section className="flex flex-col divide-y divide-line border-y border-line">
        <Link href="/dev/cards" className="group py-5 flex items-center gap-4">
          <Icon name="style" size={24} className="text-muted group-hover:text-fg transition-colors" />
          <div className="flex-1">
            <div className="font-medium">Last Card decks</div>
            <div className="text-sm text-muted">Replace card artwork (single, batch or a whole sheet) and change how many of each card are in each mode&apos;s deck.</div>
          </div>
          <Icon name="arrow_forward" className="text-faint group-hover:text-fg group-hover:translate-x-0.5 transition" />
        </Link>
        <Link href="/dev/assets" className="group py-5 flex items-center gap-4">
          <Icon name="palette" size={24} className="text-muted group-hover:text-fg transition-colors" />
          <div className="flex-1">
            <div className="font-medium">Game artwork</div>
            <div className="text-sm text-muted">Flip cards, standard playing cards, chess pieces, and Ludo tokens, dice and board. Replace any piece with your own image.</div>
          </div>
          <Icon name="arrow_forward" className="text-faint group-hover:text-fg group-hover:translate-x-0.5 transition" />
        </Link>
        <div className="py-5 flex items-center gap-4">
          <Icon name="photo_library" size={24} className="text-muted" />
          <div className="flex-1">
            <div className="font-medium">Export built-in card designs</div>
            <div className="text-sm text-muted">Saves the built-in drawing of any Last Card card that has no image file yet, as a 600×840 PNG. Your own images are never overwritten.</div>
          </div>
          <ExportCards />
        </div>
      </section>
    </div>
  );
}
