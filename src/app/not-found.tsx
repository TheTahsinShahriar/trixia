import type { Metadata } from "next";
import { Oops } from "@/components/Oops";

export const metadata: Metadata = { title: "Not found" };

export default function NotFound() {
  return (
    <Oops faces={[4, 0, 4]} title="This table's empty"
      body="There's no page here. It may have moved, or the link has a typo. Pick a game instead?" />
  );
}
