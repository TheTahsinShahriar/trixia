import { CardRender } from "./CardRender";

// Dev only: draws one Last Card card on its own, so scripts/export-cards.mjs can screenshot it to a PNG.
export default function Page() {
  return <CardRender />;
}
