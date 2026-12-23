import { createContext, useContext } from 'react'

/** { unreadCount: number, or null while unknown, refreshUnread() } */
export const UnreadContext = createContext(null)

export const useUnread = () => useContext(UnreadContext)
