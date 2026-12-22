import { useEffect, useState } from 'react'

/**
 * Delays propagating rapidly changing input (search boxes) to API calls.
 * The previous value is kept until the timeout elapses.
 */
export function useDebouncedValue(value, delay = 300) {
  const [debounced, setDebounced] = useState(value)

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])

  return debounced
}
