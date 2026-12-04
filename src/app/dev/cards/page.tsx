import { notFound } from "next/navigation";
import { CardEditor } from "./CardEditor";

// Card editor for Last Card's decks and artwork. Dev server only: the live site has no such page.
export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <CardEditor />;
}
