import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { create } from 'zustand'
import { ChevronRight } from 'lucide-react'
import { cx } from './ui'

export type MenuItem =
  | { kind?: 'item'; label: string; icon?: ReactNode; shortcut?: string; onSelect: () => void; danger?: boolean; disabled?: boolean }
  | { kind: 'separator' }
  | { kind: 'submenu'; label: string; icon?: ReactNode; items: MenuItem[] }
  | { kind: 'custom'; render: (close: () => void) => ReactNode }

interface MenuState {
  menu: { x: number; y: number; items: MenuItem[] } | null
  open(x: number, y: number, items: MenuItem[]): void
  close(): void
}

export const useMenu = create<MenuState>()((set) => ({
  menu: null,
  open: (x, y, items) => set({ menu: { x, y, items } }),
  close: () => set({ menu: null }),
}))

function MenuList({ items, x, y, onClose, sub }: { items: MenuItem[]; x: number; y: number; onClose: () => void; sub?: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, setPos] = useState({ x, y })
  const [openSub, setOpenSub] = useState<number | null>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const r = el.getBoundingClientRect()
    setPos({
      x: x + r.width > window.innerWidth - 8 ? Math.max(8, sub ? x - r.width - 200 : window.innerWidth - r.width - 8) : x,
      y: y + r.height > window.innerHeight - 8 ? Math.max(8, window.innerHeight - r.height - 8) : y,
    })
  }, [x, y, sub])
  return (
    <div
      ref={ref}
      role="menu"
      className="pop-in fixed z-[60] min-w-[210px] rounded-none border border-rule bg-surface py-1 shadow-pop"
      style={{ left: pos.x, top: pos.y }}
      onMouseDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => e.preventDefault()}
    >
      {items.map((it, i) => {
        if (it.kind === 'separator') return <div key={i} className="my-1 border-t border-rule" />
        if (it.kind === 'custom') return <div key={i}>{it.render(onClose)}</div>
        if (it.kind === 'submenu')
          return (
            <div key={i} className="relative" onMouseEnter={() => setOpenSub(i)} onMouseLeave={() => setOpenSub(null)}>
              <div className={cx('mx-1 flex h-8 items-center gap-2.5 rounded-none px-2.5 text-[14.5px] text-ink', openSub === i && 'bg-ink/[0.06]')}>
                <span className="w-4 text-ink-3">{it.icon}</span>
                <span className="flex-1">{it.label}</span>
                <ChevronRight size={13} className="text-ink-3" />
              </div>
              {openSub === i && <SubMenu parent={ref} index={i} items={it.items} onClose={onClose} />}
            </div>
          )
        return (
          <button
            key={i}
            role="menuitem"
            disabled={it.disabled}
            className={cx(
              'mx-1 flex h-8 w-[calc(100%-8px)] items-center gap-2.5 rounded-none px-2.5 text-left text-[14.5px] hover:bg-ink/[0.06] disabled:opacity-40',
              it.danger ? 'text-signal' : 'text-ink',
            )}
            onClick={() => {
              onClose()
              it.onSelect()
            }}
          >
            <span className="w-4 text-ink-3">{it.icon}</span>
            <span className="flex-1">{it.label}</span>
            {it.shortcut && <span className="font-sans tabular-nums text-[11.5px] text-ink-3">{it.shortcut}</span>}
          </button>
        )
      })}
    </div>
  )
}

function SubMenu({ parent, index, items, onClose }: { parent: React.RefObject<HTMLDivElement | null>; index: number; items: MenuItem[]; onClose: () => void }) {
  const r = parent.current?.getBoundingClientRect()
  const row = parent.current?.children[index]?.getBoundingClientRect()
  if (!r || !row) return null
  return <MenuList items={items} x={r.right - 4} y={row.top - 4} onClose={onClose} sub />
}

export function ContextMenuHost() {
  const { menu, close } = useMenu()
  useEffect(() => {
    if (!menu) return
    const onDown = () => close()
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    window.addEventListener('blur', onDown)
    window.addEventListener('wheel', onDown, { passive: true })
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('blur', onDown)
      window.removeEventListener('wheel', onDown)
    }
  }, [menu, close])
  if (!menu) return null
  return <MenuList items={menu.items} x={menu.x} y={menu.y} onClose={close} />
}
