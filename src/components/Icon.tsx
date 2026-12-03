/** Material Symbols Rounded, weight 400. `fill` switches to the filled variant (used for active nav items). */
export function Icon({ name, className = "", fill = false, size = 20 }: { name: string; className?: string; fill?: boolean; size?: number }) {
  return (
    <span aria-hidden className={`material-symbols-rounded select-none leading-none ${className}`}
      style={{ fontSize: size, fontVariationSettings: `'FILL' ${fill ? 1 : 0}, 'wght' 400, 'GRAD' 0, 'opsz' ${Math.min(48, Math.max(20, size))}` }}>
      {name}
    </span>
  );
}
