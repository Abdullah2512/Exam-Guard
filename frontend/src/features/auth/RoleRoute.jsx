import { Outlet } from 'react-router-dom'
import { getItemForUser } from '../../app/navigation.js'
import NoAccess from '../../pages/NoAccess.jsx'
import { useAuth } from './useAuth.js'

/**
 * Shows a module's pages only to roles that have it in their navigation. This
 * keeps the interface honest; the API still authorizes every request itself.
 */
export default function RoleRoute({ item }) {
  const { user } = useAuth()
  return getItemForUser(item, user) ? <Outlet /> : <NoAccess />
}
