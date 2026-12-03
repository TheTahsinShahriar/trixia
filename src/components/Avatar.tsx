export function Avatar({ name, size = 28 }: { name: string; size?: number }) {
  return (
    <span className="shrink-0 rounded-full border border-line-strong bg-raised flex items-center justify-center font-medium text-muted uppercase"
      style={{ width: size, height: size, fontSize: size * 0.42 }}>
      {(name.trim()[0] ?? "?")}
    </span>
  );
}
