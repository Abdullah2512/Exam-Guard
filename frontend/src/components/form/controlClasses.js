/** Shared look of inputs and selects; text-base below sm stops iOS zooming. */
export function getControlClasses(error) {
  return `h-11 w-full border bg-surface pl-3 text-base focus:outline-2 focus:-outline-offset-1 disabled:bg-canvas disabled:text-ink-muted sm:text-sm ${
    error ? 'border-danger focus:outline-danger' : 'border-ink-muted focus:outline-teal'
  }`
}
