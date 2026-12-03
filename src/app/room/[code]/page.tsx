import { Suspense } from "react";
import { RoomFromUrl } from "./RoomClient";

export const metadata = { title: "Room" };

export default function Page() {
  return (
    <Suspense fallback={<p className="text-center text-slate-400 mt-16">Joining room…</p>}>
      <RoomFromUrl />
    </Suspense>
  );
}
