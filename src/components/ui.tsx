import { useEffect, useId, useRef, type ComponentProps, type ReactNode } from 'react'
import { X } from 'lucide-react'

type ButtonTone = 'primary' | 'secondary' | 'plain'

export function buttonClass(tone: ButtonTone = 'primary') {
  return `button button--${tone}`
}

export function Button({ tone = 'primary', className = '', type = 'button', ...props }:
  ComponentProps<'button'> & { tone?: ButtonTone }) {
  return <button type={type} className={`${buttonClass(tone)} ${className}`} {...props} />
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>
}

export function Card({ className = '', ...props }: ComponentProps<'section'>) {
  return <section className={`card ${className}`} {...props} />
}

export function Dialog({ title, open, onClose, children }:
  { title: string; open: boolean; onClose: () => void; children: ReactNode }) {
  const label = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    if (open && element && !element.open) element.showModal()
    return () => { if (element?.open) element.close() }
  }, [open])

  return (
    <dialog ref={dialog} aria-labelledby={label} onCancel={(event) => { event.preventDefault(); onClose() }}>
      <div className="dialog-heading">
        <h2 id={label}>{title}</h2>
        <Button tone="plain" onClick={onClose} aria-label="Close dialog"><X size={19} /></Button>
      </div>
      {children}
    </dialog>
  )
}

export function Status({ kind = 'info', children }: { kind?: 'info' | 'error'; children: ReactNode }) {
  return <div className={`status status--${kind}`} role={kind === 'error' ? 'alert' : 'status'}>{children}</div>
}
