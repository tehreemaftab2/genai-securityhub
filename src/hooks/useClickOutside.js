import { useEffect } from 'react'

/**
 * Calls `handler` when a pointer press happens outside of `ref`.
 * Used to dismiss transient UI such as the notifications panel.
 */
export function useClickOutside(ref, handler, enabled = true) {
  useEffect(() => {
    if (!enabled) return undefined

    const handlePointerDown = (event) => {
      if (!ref.current || ref.current.contains(event.target)) return
      handler(event)
    }

    document.addEventListener('mousedown', handlePointerDown)

    return () => document.removeEventListener('mousedown', handlePointerDown)
  }, [ref, handler, enabled])
}
