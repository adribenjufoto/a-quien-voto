import { useEffect, useState } from 'react'
import { create } from 'zustand'
import { Button, Modal } from './ui'

type AskOpts = {
  title: string
  message?: string
  confirmLabel: string
  danger?: boolean
  input?: { value: string; placeholder?: string }
}
type AskState = {
  req: (AskOpts & { resolve: (v: string | boolean | null) => void }) | null
}

const useAsk = create<AskState>()(() => ({ req: null }))

/** In-app confirm / prompt (the desktop webview may not show the browser's own dialogs). */
export function ask(opts: AskOpts & { input: AskOpts['input'] & object }): Promise<string | null>
export function ask(opts: AskOpts): Promise<boolean>
export function ask(opts: AskOpts): Promise<string | boolean | null> {
  return new Promise((resolve) => useAsk.setState({ req: { ...opts, resolve } }))
}

export function AskHost() {
  const req = useAsk((s) => s.req)
  const [value, setValue] = useState('')
  useEffect(() => setValue(req?.input?.value ?? ''), [req])
  const close = (v: string | boolean | null) => {
    req?.resolve(v)
    useAsk.setState({ req: null })
  }
  const ok = () => (req?.input ? value.trim() && close(value.trim()) : close(true))
  return (
    <Modal open={!!req} onClose={() => close(req?.input ? null : false)} title={req?.title} label={req?.title} width={480}>
      {req && (
        <div className="px-6 pt-5 pb-6">
          {req.input && (
            <input
              autoFocus
              value={value}
              placeholder={req.input.placeholder}
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && ok()}
              className="field text-[20px] font-semibold"
            />
          )}
          {req.message && <p className="mt-3 text-[15.5px] leading-relaxed text-ink-2">{req.message}</p>}
          <div className="mt-6 flex justify-end gap-2">
            <Button onClick={() => close(req.input ? null : false)}>Cancelar</Button>
            <Button autoFocus={!req.input} variant={req.danger ? 'danger' : 'primary'} disabled={!!req.input && !value.trim()} onClick={ok}>
              {req.confirmLabel}
            </Button>
          </div>
        </div>
      )}
    </Modal>
  )
}
