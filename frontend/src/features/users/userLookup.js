import { fetchUser, fetchUsers } from './userService.js'

/** Any user account; only administrators can search them. */
export const userLookup = {
  fetchPage: fetchUsers,
  fetchOne: fetchUser,
  toOption: ({ id, givenName, familyName, email }) => ({
    id,
    label: `${givenName} ${familyName}`,
    detail: email,
  }),
}
