import { useEffect, useRef, useState } from 'react'

export function ActionDialog({ title, message, inputLabel, inputPlaceholder, confirmLabel = 'Confirmar', danger = false, onCancel, onConfirm }) {
  const dialogRef = useRef(null)
  const inputRef = useRef(null)
  const [value, setValue] = useState('')
  useEffect(() => {
    const dialog = dialogRef.current
    if (dialog && !dialog.open) dialog.showModal()
    inputRef.current?.focus()
    return () => { if (dialog?.open) dialog.close() }
  }, [])
  return <dialog ref={dialogRef} className="action-dialog" aria-labelledby="action-dialog-title"
    onCancel={onCancel} onClick={event => { if (event.target === dialogRef.current) onCancel?.() }}>
    <form method="dialog" onSubmit={event => { event.preventDefault(); onConfirm?.(value) }}>
      <header className="action-dialog-header"><h2 id="action-dialog-title">{title}</h2></header>
      <div className="action-dialog-body"><p>{message}</p>
        {inputLabel ? <label className="field action-dialog-input"><span>{inputLabel}</span><textarea ref={inputRef} value={value} placeholder={inputPlaceholder} onChange={event => setValue(event.target.value)} required rows={3} /></label> : null}
      </div>
      <footer className="action-dialog-footer"><button type="button" className="button secondary" onClick={onCancel}>Cancelar</button><button type="submit" className={danger ? 'button danger' : 'button primary'}>{confirmLabel}</button></footer>
    </form>
  </dialog>
}
