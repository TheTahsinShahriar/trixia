import { notFound } from "next/navigation";
import { AssetEditor } from "./AssetEditor";

// Artwork for every game's replaceable pieces. Dev server only.
export default function Page() {
  if (process.env.NODE_ENV !== "development") notFound();
  return <AssetEditor />;
}
