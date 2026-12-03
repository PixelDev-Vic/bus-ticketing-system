import { useEffect, useRef, useState } from 'react'
import Button from './Button'

const EXIT_MS = 180 // closing is quicker than opening

// Simple dialog used for confirmations and forms. Esc or the backdrop closes it.
// When closed it stays on screen for a short exit animation, showing the content it had while open.
export default function Modal({ open, title, children, onClose, footer }) {
  const panel = useRef(null)
  const [mounted, setMounted] = useState(open)
  const [closing, setClosing] = useState(false)
  // Callers often clear their data as they close the dialog, so keep what was last shown.
  const lastContent = useRef({ title, children, footer })
  if (open) lastContent.current = { title, children, footer }

  useEffect(() => {
    if (open) {
      setMounted(true)
      setClosing(false)
      return
    }
    if (!mounted) return
    setClosing(true)
    const timer = setTimeout(() => {
      setMounted(false)
      setClosing(false)
    }, EXIT_MS)
    return () => clearTimeout(timer)
  }, [open, mounted])

  // Pages pass a new onClose on every render (each keystroke), so read the latest one from a ref.
  // Otherwise the effect below re-runs on each keystroke and moves the cursor back to the first field.
  const closeRef = useRef(onClose)
  useEffect(() => {
    closeRef.current = onClose
  })

  // Runs only when the dialog opens: focus the first field once, Esc closes, page behind can't scroll.
  // `mounted` is included because the panel only exists after the first render with mounted = true.
  useEffect(() => {
    if (!open || !mounted) return
    const onKey = (e) => e.key === 'Escape' && closeRef.current?.()
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    panel.current?.querySelector('input, select, button')?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, mounted])

  if (!mounted) return null
  const content = lastContent.current
  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6 ${closing ? 'pointer-events-none' : ''}`}
    >
      <div
        className={`${closing ? 'backdrop-out' : 'backdrop-in'} absolute inset-0 bg-ink/40 sm:backdrop-blur-sm`}
        onClick={onClose}
      />
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-label={content.title}
        className={`${closing ? 'dialog-out' : 'dialog-in'} relative max-h-[92dvh] w-full overflow-y-auto rounded-t-[28px] bg-white p-6 shadow-2xl sm:max-w-md sm:rounded-[28px]`}
      >
        <h2 className="text-lg font-bold">{content.title}</h2>
        <div className="mt-3">{content.children}</div>
        {content.footer && (
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">{content.footer}</div>
        )}
      </div>
    </div>
  )
}

export function ConfirmModal({
  open,
  title,
  children,
  confirmLabel,
  cancelLabel = 'Go back',
  tone = 'primary',
  loading,
  onConfirm,
  onClose,
}) {
  return (
    <Modal
      open={open}
      title={title}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button variant={tone === 'danger' ? 'danger-solid' : 'primary'} loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="text-sm leading-relaxed text-muted">{children}</div>
    </Modal>
  )
}
