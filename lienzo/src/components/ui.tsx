import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { X } from 'lucide-react'

export const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function IconButton({ active, className, children, label, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean; label: string }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cx(
        'inline-flex h-8 w-8 items-center justify-center rounded-none text-ink-2 transition-colors duration-150 hover:bg-ink/[0.06] hover:text-ink disabled:opacity-35 disabled:hover:bg-transparent',
        active && 'bg-ink/[0.08] text-ink',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  )
}

export function Button({ variant = 'ghost', className, ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'ghost' | 'danger' | 'outline' }) {
  return (
    <button
      type="button"
      className={cx(
        'inline-flex h-8 items-center gap-2 rounded-none px-3 text-[14.5px] font-medium transition-all duration-150 disabled:opacity-40',
        variant === 'primary' && 'bg-ink text-paper hover:opacity-90',
        variant === 'ghost' && 'text-ink-2 hover:bg-ink/[0.06] hover:text-ink',
        variant === 'outline' && 'border border-ink/70 text-ink hover:bg-ink hover:text-paper',
        variant === 'danger' && 'bg-[#b23a26] text-white hover:opacity-90',
        className,
      )}
      {...rest}
    />
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-none border border-rule-2 bg-surface-2 px-1.5 py-px font-sans tabular-nums text-[11.5px] text-ink-2">{children}</kbd>
}

export function Modal({ open, onClose, children, width = 560, title, label }: { open: boolean; onClose: () => void; children: ReactNode; width?: number; title?: ReactNode; label?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-[#131316]/35 pt-[10vh] fade-in" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-label={label} className="pop-in relative max-h-[80vh] overflow-hidden rounded-none bg-surface shadow-pop" style={{ width }}>
        {title && (
          <div className="flex items-center justify-between border-b border-rule px-6 py-4">
            <div className="display text-[24px]">{title}</div>
            <IconButton label="Cerrar" onClick={onClose}>
              <X size={16} />
            </IconButton>
          </div>
        )}
        {children}
      </div>
    </div>
  )
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-2 py-10">
      <div className="display text-[26px] text-ink-2">{title}</div>
      {children && <div className="max-w-md text-[14.5px] text-ink-3">{children}</div>}
    </div>
  )
}
