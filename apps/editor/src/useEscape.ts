import { useEffect } from 'preact/hooks'

/**
 * Close a dialog with Escape wherever the focus is. A handler on the dialog
 * itself misses the key once the focused button is disabled or removed.
 */
export const useEscape = (open: boolean, onClose: () => void): void => {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      e.preventDefault()
      e.stopPropagation()
      onClose()
    }
    window.addEventListener('keydown', onKey, { capture: true })
    return () => window.removeEventListener('keydown', onKey, { capture: true })
  }, [open, onClose])
}
