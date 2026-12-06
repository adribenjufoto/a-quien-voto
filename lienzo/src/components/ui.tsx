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
        'inline-flex h-8 w-8 items-center justify-center rounded-[4px] text-ink-2 transition-colors duration-150 hover:bg-ink/[0.06] hover:text-ink disabled:opacity-35 disabled:hover:bg-transparent',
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
        'inline-flex h-8 items-center gap-2 rounded-[4px] px-3 text-[13px] font-medium transition-all duration-150 disabled:opacity-40',
        variant === 'primary' && 'bg-ink text-paper hover:opacity-90',
        variant === 'ghost' && 'text-ink-2 hover:bg-ink/[0.06] hover:text-ink',
        variant === 'outline' && 'border border-rule-2 text-ink hover:border-ink',
        variant === 'danger' && 'bg-signal text-white hover:opacity-90',
        className,
      )}
      {...rest}
    />
  )
}

export function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded-[3px] border border-rule-2 bg-surface-2 px-1.5 py-px font-mono text-[10px] text-ink-2">{children}</kbd>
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
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-ink/20 pt-[10vh] backdrop-blur-[2px] fade-in" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div ref={ref} role="dialog" aria-label={label} className="pop-in relative max-h-[80vh] overflow-hidden rounded-[6px] bg-surface shadow-pop" style={{ width }}>
        {title && (
          <div className="flex items-center justify-between border-b border-rule px-6 py-4">
            <div className="display text-[26px]">{title}</div>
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
      <div className="display text-[28px] text-ink-2">{title}</div>
      {children && <div className="max-w-md text-[13px] text-ink-3">{children}</div>}
    </div>
  )
}
