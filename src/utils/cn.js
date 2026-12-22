/**
 * Joins class names, skipping falsey values.
 * Keeps conditional Tailwind classes readable without extra dependencies.
 */
export function cn(...classes) {
  return classes.filter(Boolean).join(' ')
}
