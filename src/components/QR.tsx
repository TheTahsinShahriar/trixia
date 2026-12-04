"use client";
import { useEffect, useRef, useState } from "react";
import QRCode from "qrcode";
import jsQR from "jsqr";
import { Icon } from "./Icon";

/** A QR code for `text`, drawn white on dark so it suits the app (scanners read inverted codes fine; we also invert). */
export function QRShow({ text, size = 260 }: { text: string; size?: number }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    QRCode.toDataURL(text, { errorCorrectionLevel: "L", margin: 2, width: size * 2, color: { dark: "#0b0c0e", light: "#ffffff" } }).then(setUrl);
  }, [text, size]);
  // eslint-disable-next-line @next/next/no-img-element
  return url ? <img src={url} alt="Connection code" width={size} height={size} className="rounded-xl anim-land" /> : <div style={{ width: size, height: size }} className="rounded-xl bg-white/5 animate-pulse" />;
}

type Detector = { detect: (s: CanvasImageSource) => Promise<{ rawValue: string }[]> };

/** Camera scanner: uses the built-in barcode reader where there is one (Android), otherwise jsQR (iPhone, desktop). */
export function QRScan({ onCode, accept = () => true }: { onCode: (text: string) => void; accept?: (text: string) => boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState("");
  const done = useRef(false);
  useEffect(() => {
    let stream: MediaStream | null = null, raf = 0, stopped = false;
    const canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const W = (window as unknown as { BarcodeDetector?: new (o: object) => Detector }).BarcodeDetector;
    const detector = W ? new W({ formats: ["qr_code"] }) : null;
    const found = (text: string) => {
      if (done.current || !accept(text)) return false;
      done.current = true; navigator.vibrate?.(40); onCode(text); return true;
    };
    const tick = async () => {
      if (stopped) return;
      const v = video.current;
      if (v && v.readyState >= 2 && v.videoWidth) {
        try {
          if (detector) {
            const r = await detector.detect(v);
            if (r[0] && found(r[0].rawValue)) return;
          } else {
            const w = 640, h = Math.round((640 * v.videoHeight) / v.videoWidth);
            canvas.width = w; canvas.height = h; ctx.drawImage(v, 0, 0, w, h);
            const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "attemptBoth" });
            if (r && found(r.data)) return;
          }
        } catch {}
      }
      raf = requestAnimationFrame(tick);
    };
    navigator.mediaDevices?.getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((s) => { stream = s; if (stopped) { s.getTracks().forEach((t) => t.stop()); return; } video.current!.srcObject = s; video.current!.play().catch(() => {}); tick(); })
      .catch(() => setError("Camera unavailable. Allow camera access, or paste the code below."));
    return () => { stopped = true; cancelAnimationFrame(raf); stream?.getTracks().forEach((t) => t.stop()); };
  }, [onCode, accept]);

  return (
    <div className="relative w-[260px] h-[260px] rounded-xl overflow-hidden bg-black/60 border border-line">
      <video ref={video} playsInline muted className="w-full h-full object-cover" />
      {/* Viewfinder corners */}
      <div className="absolute inset-8 pointer-events-none">
        {["top-0 left-0 border-t-2 border-l-2", "top-0 right-0 border-t-2 border-r-2", "bottom-0 left-0 border-b-2 border-l-2", "bottom-0 right-0 border-b-2 border-r-2"].map((c) => (
          <span key={c} className={`absolute w-7 h-7 border-white/90 rounded-[4px] ${c}`} />
        ))}
        <span className="absolute inset-x-2 h-0.5 bg-sky-400/80 shadow-[0_0_12px_rgb(56_189_248)] animate-[scan_2.2s_ease-in-out_infinite]" />
      </div>
      {error && <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 p-6 text-center text-sm text-muted bg-black/70"><Icon name="no_photography" />{error}</div>}
    </div>
  );
}
