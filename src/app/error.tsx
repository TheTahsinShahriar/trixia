"use client";
import { useEffect } from "react";
import { Oops } from "@/components/Oops";
import { Icon } from "@/components/Icon";

export default function Error({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <Oops faces={[5, 0, 0]} title="Something knocked the table"
      body="This page hit a snag. Your saved games and profile are safe on this device. Try again, or head somewhere else.">
      <button onClick={() => retry()} className="btn-primary"><Icon name="refresh" size={18} />Try again</button>
    </Oops>
  );
}
