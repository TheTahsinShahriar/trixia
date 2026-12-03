import { Suspense } from "react";
import { RoomFromUrl } from "./RoomClient";

export const metadata = { title: "Room" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-center text-muted mt-24 font-mono text-sm">Joining room…</p>}>
      <RoomFromUrl />
    </Suspense>
  );
}
