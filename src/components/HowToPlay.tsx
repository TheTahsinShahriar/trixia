import { RULES } from "@/games/rules";
import { Icon } from "./Icon";

/** The rules for one game: goal, rules in order, extra sections (such as modes) and controls. */
export function RulesBody({ id, compact }: { id: string; compact?: boolean }) {
  const r = RULES[id];
  if (!r) return null;
  const list = (items: string[]) => (
    <ul className="flex flex-col gap-2.5">
      {items.map((t, i) => (
        <li key={i} className="flex gap-3 text-[15px] leading-relaxed text-fg/85">
          <span className="mt-[0.6em] w-1.5 h-1.5 rounded-full bg-white/30 shrink-0" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
  const heading = (t: string) => <h3 className="text-xs font-medium uppercase tracking-[0.08em] text-faint mb-3">{t}</h3>;
  return (
    <div className={`flex flex-col ${compact ? "gap-6" : "gap-8"}`}>
      <div className="flex gap-3 items-start">
        <Icon name="flag" size={20} className="text-muted mt-0.5" />
        <p className="text-base font-medium leading-relaxed">{r.goal}</p>
      </div>
      <section>{heading("Rules")}{list(r.rules)}</section>
      {r.more?.map((m) => <section key={m.title}>{heading(m.title)}{list(m.items)}</section>)}
      {r.controls && <section>{heading("Controls")}{list(r.controls)}</section>}
    </div>
  );
}

/** Sheet that slides over the play area. Lives inside the stage, so it also works in fullscreen. */
export function RulesSheet({ id, title, open, onClose }: { id: string; title: string; open: boolean; onClose: () => void }) {
  return (
    <div className={`absolute inset-0 z-30 flex justify-end transition-[visibility] ${open ? "visible" : "invisible delay-200"}`} aria-hidden={!open}>
      <button aria-label="Close rules" tabIndex={-1} onClick={onClose}
        className={`absolute inset-0 bg-black/50 backdrop-blur-[2px] transition-opacity duration-200 ${open ? "opacity-100" : "opacity-0"}`} />
      <div role="dialog" aria-label={`How to play ${title}`}
        className={`relative h-full w-full sm:w-[420px] bg-bg sm:border-l border-line shadow-2xl flex flex-col transition-transform duration-200 ease-out ${open ? "translate-x-0" : "translate-x-full"}`}>
        <div className="h-12 px-4 flex items-center gap-2 border-b border-line shrink-0">
          <Icon name="menu_book" size={18} className="text-muted" />
          <span className="font-medium text-sm">How to play {title}</span>
          <button onClick={onClose} aria-label="Close" className="ml-auto w-9 h-9 -mr-1.5 rounded-md hover:bg-white/5 flex items-center justify-center text-muted hover:text-fg transition-colors">
            <Icon name="close" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 sm:p-6"><RulesBody id={id} compact /></div>
      </div>
    </div>
  );
}
