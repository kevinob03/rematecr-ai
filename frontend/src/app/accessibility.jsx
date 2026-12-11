import { createContext, useContext, useEffect, useRef, useState } from 'react'
import { Eye, RotateCcw, X } from 'lucide-react'

const ACCESSIBILITY_KEY = 'rematecr-accessibility-v1'
const AccessibilityContext = createContext(null)

export function getInitialAccessibilityPreferences() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(ACCESSIBILITY_KEY) || 'null')
    return {
      textScale: ['normal', 'large', 'largest'].includes(saved?.textScale) ? saved.textScale : 'normal',
      highContrast: typeof saved?.highContrast === 'boolean' ? saved.highContrast : false,
      reducedMotion: typeof saved?.reducedMotion === 'boolean'
        ? saved.reducedMotion
        : Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    }
  } catch {
    return {
      textScale: 'normal',
      highContrast: false,
      reducedMotion: Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    }
  }
}

export function applyAccessibilityPreferences(preferences) {
  const root = document.documentElement
  root.dataset.textScale = preferences.textScale
  root.dataset.contrast = preferences.highContrast ? 'high' : 'standard'
  root.dataset.motion = preferences.reducedMotion ? 'reduced' : 'standard'
}

function savePreferences(preferences) {
  try {
    window.localStorage.setItem(ACCESSIBILITY_KEY, JSON.stringify(preferences))
  } catch {
    // Preferences remain active for this tab if browser storage is unavailable.
  }
}

export function AccessibilityProvider({ children }) {
  const [preferences, setPreferences] = useState(getInitialAccessibilityPreferences)

  useEffect(() => {
    applyAccessibilityPreferences(preferences)
    savePreferences(preferences)
  }, [preferences])

  function updatePreference(name, value) {
    setPreferences(current => ({ ...current, [name]: value }))
  }

  function resetPreferences() {
    setPreferences({
      textScale: 'normal',
      highContrast: false,
      reducedMotion: Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
    })
  }

  return <AccessibilityContext.Provider value={{ preferences, updatePreference, resetPreferences }}>
    {children}
  </AccessibilityContext.Provider>
}

export function useAccessibility() {
  const value = useContext(AccessibilityContext)
  if (!value) throw new Error('useAccessibility debe usarse dentro de AccessibilityProvider')
  return value
}

export function AccessibilityControl() {
  const { preferences, updatePreference, resetPreferences } = useAccessibility()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef(null)
  const dialogRef = useRef(null)
  const closeRef = useRef(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!open || !dialog) return undefined
    if (!dialog.open) dialog.showModal()
    closeRef.current?.focus()
    return () => {
      if (dialog.open) dialog.close()
      triggerRef.current?.focus()
    }
  }, [open])

  return <>
    <button
      ref={triggerRef}
      type="button"
      className="accessibility-toggle"
      aria-label="Abrir opciones de accesibilidad"
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-controls="accessibility-dialog"
      title="Opciones de accesibilidad"
      onClick={() => setOpen(true)}
    >
      <Eye size={17} aria-hidden="true" />
      <span>Accesibilidad</span>
    </button>
    <dialog
      ref={dialogRef}
      id="accessibility-dialog"
      className="accessibility-dialog"
      aria-labelledby="accessibility-title"
      onCancel={event => { event.preventDefault(); setOpen(false) }}
      onClose={() => setOpen(false)}
      onClick={event => { if (event.target === dialogRef.current) setOpen(false) }}
    >
      <header className="accessibility-dialog-header">
        <div><span className="panel-icon"><Eye size={19} aria-hidden="true" /></span><h2 id="accessibility-title">Accesibilidad</h2></div>
        <button ref={closeRef} type="button" className="accessibility-close" aria-label="Cerrar opciones de accesibilidad" onClick={() => setOpen(false)}>
          <X size={18} aria-hidden="true" />
        </button>
      </header>
      <div className="accessibility-dialog-body">
        <label className="accessibility-size" htmlFor="accessibility-text-size">
          <span>Tamaño del texto</span>
          <select id="accessibility-text-size" value={preferences.textScale} onChange={event => updatePreference('textScale', event.target.value)}>
            <option value="normal">Estándar</option>
            <option value="large">Grande (125%)</option>
            <option value="largest">Muy grande (150%)</option>
          </select>
        </label>
        <label className="accessibility-option">
          <span><strong>Contraste alto</strong><small>Refuerza texto, bordes y foco.</small></span>
          <input type="checkbox" checked={preferences.highContrast} onChange={event => updatePreference('highContrast', event.target.checked)} />
        </label>
        <label className="accessibility-option">
          <span><strong>Reducir movimiento</strong><small>Detiene animaciones y cambios automáticos.</small></span>
          <input type="checkbox" checked={preferences.reducedMotion} onChange={event => updatePreference('reducedMotion', event.target.checked)} />
        </label>
      </div>
      <footer className="accessibility-dialog-footer">
        <button type="button" className="button secondary" onClick={resetPreferences}><RotateCcw size={15} aria-hidden="true" /> Restablecer</button>
        <button type="button" className="button primary" onClick={() => setOpen(false)}>Listo</button>
      </footer>
    </dialog>
  </>
}
