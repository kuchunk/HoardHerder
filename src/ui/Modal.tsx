import { useEffect, useId, useRef, type ReactNode } from 'react'

interface Props {
  title: string
  onClose(): void
  children: ReactNode
}

export function Modal({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const headingRef = useRef<HTMLHeadingElement>(null)
  const heading = useId()

  useEffect(() => {
    const dialog = ref.current!
    if (!dialog.open) dialog.showModal()
    // Otherwise the browser highlights the Close button.
    headingRef.current!.focus()
    return () => dialog.close()
  }, [])

  return (
    <dialog
      ref={ref}
      className="modal"
      aria-labelledby={heading}
      onCancel={event => {
        // File pickers inside the dialog also send cancel events.
        if (event.target !== ref.current) return
        event.preventDefault()
        onClose()
      }}
    >
      <div className="modal-head">
        <h2 id={heading} ref={headingRef} tabIndex={-1}>{title}</h2>
        <button className="icon" aria-label="Close" onClick={onClose}>
          <span aria-hidden="true">×</span>
        </button>
      </div>
      {children}
    </dialog>
  )
}
