// Camera QR scanner for the conductor (uses html5-qrcode). Calls onScan once with the decoded text.
import { useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Notice } from './ui/Feedback'

export default function QrScanner({ onScan }) {
  const id = `qr-${useId().replace(/:/g, '')}`
  const scanner = useRef(null)
  const done = useRef(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const qr = new Html5Qrcode(id)
    scanner.current = qr
    let running = false
    qr.start(
      { facingMode: 'environment' },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (text) => {
        if (done.current) return
        done.current = true
        onScan(text.trim())
      },
      () => {}, // no code in this frame yet
    )
      .then(() => {
        running = true
      })
      .catch(() => setError('The camera is not available. Allow camera access, or type the reference no. below.'))

    return () => {
      if (running)
        qr.stop()
          .then(() => qr.clear())
          .catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  return (
    <div>
      {/* The box stays in the page for the scanner library, but collapses when the camera fails. */}
      <div
        id={id}
        className={`mx-auto w-full max-w-xs overflow-hidden rounded-2xl bg-ink/90 ${error ? 'hidden' : 'aspect-square'}`}
      />
      <Notice tone="warning" className="mt-3">
        {error}
      </Notice>
    </div>
  )
}
