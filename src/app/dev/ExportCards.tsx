"use client";
import { useState } from "react";
import { Icon } from "@/components/Icon";

export function ExportCards() {
  const [state, setState] = useState<"idle" | "busy" | string>("idle");
  return (
    <div className="flex flex-col items-end gap-1">
      <button className="btn-secondary" disabled={state === "busy"} onClick={async () => {
        setState("busy");
        const r = await fetch("/dev/export-cards", { method: "POST" });
        setState(r.ok ? `Exported ${(await r.json()).count} images` : "Export failed");
      }}><Icon name={state === "busy" ? "hourglass_top" : "download"} size={18} />{state === "busy" ? "Exporting…" : "Export"}</button>
      {state !== "idle" && state !== "busy" && <span className="text-xs text-faint fade-up">{state}</span>}
    </div>
  );
}
