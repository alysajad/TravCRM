import { useEffect } from 'react'

// Existing dialogs keep their own actions and state; this supplies shared keyboard behavior.
export function useDialogAccessibility() {
  useEffect(() => {
    let active: HTMLElement | null = null
    let returnFocus: HTMLElement | null = null
    const focusables = () => active ? [...active.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]')].filter(el => el.getClientRects().length && !el.closest('[inert]')) : []
    const sync = () => {
      const dialogs = document.querySelectorAll<HTMLElement>('.crm-theme .modal, .crm-theme .merge-drawer')
      const next = dialogs[dialogs.length - 1] || null
      if (next === active) return
      if (!next) {
        active = null
        if (returnFocus?.isConnected) returnFocus.focus({ preventScroll: true })
        returnFocus = null
        return
      }
      if (!active) returnFocus = document.activeElement as HTMLElement
      active = next
      active.setAttribute('role', 'dialog')
      active.setAttribute('aria-modal', 'true')
      if (!active.hasAttribute('aria-label') && !active.hasAttribute('aria-labelledby')) active.setAttribute('aria-label', active.querySelector('h2,h3')?.textContent || 'Dialog')
      active.tabIndex = -1
      const close = active.querySelector<HTMLButtonElement>('.modal-head > button')
      if (close && !close.textContent?.trim() && !close.hasAttribute('aria-label')) close.setAttribute('aria-label', 'Close')
      ;(focusables()[0] || active).focus({ preventScroll: true })
    }
    const keydown = (event: KeyboardEvent) => {
      if (!active || event.defaultPrevented) return
      if (event.key === 'Escape') {
        if ((event.target as HTMLElement)?.getAttribute('aria-expanded') === 'true') return
        const close = active.querySelector<HTMLButtonElement>('.modal-head > button')
        if (close) { event.preventDefault(); close.click() }
      }
      if (event.key === 'Tab') {
        const items = focusables(), first = items[0], last = items[items.length - 1]
        if (!first) { event.preventDefault(); active.focus(); return }
        if (event.shiftKey && (document.activeElement === first || !items.includes(document.activeElement as HTMLElement))) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && (document.activeElement === last || !items.includes(document.activeElement as HTMLElement))) { event.preventDefault(); first.focus() }
      }
    }
    const observer = new MutationObserver(sync)
    observer.observe(document.body, { childList: true, subtree: true })
    document.addEventListener('keydown', keydown)
    sync()
    return () => { observer.disconnect(); document.removeEventListener('keydown', keydown) }
  }, [])
}
