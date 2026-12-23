import { createContext, useContext } from 'react'

export const ToastContext = createContext(() => {})

/** Returns showToast(message), for confirming that an action succeeded. */
export function useToast() {
  return useContext(ToastContext)
}
