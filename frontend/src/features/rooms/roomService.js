import apiClient from '../../services/apiClient.js'

const BASE = '/rooms'

async function getData(path) {
  const response = await apiClient.get(path)
  return response.data.data
}

/** Resolves to { items, meta }. Each room has its `capacity` and `seatCount`. */
export async function fetchRooms(params) {
  const response = await apiClient.get(BASE, { params })
  return { items: response.data.data, meta: response.data.meta }
}

export const fetchRoom = (id) => getData(`${BASE}/${id}`)
export const fetchSeats = (roomId) => getData(`${BASE}/${roomId}/seats`)

export async function fetchRoomWithSeats(id) {
  const [room, seats] = await Promise.all([fetchRoom(id), fetchSeats(id)])
  return { ...room, seats }
}

export async function createRoom(values) {
  const response = await apiClient.post(BASE, values)
  return response.data.data
}

export const updateRoom = (id, changes) => apiClient.patch(`${BASE}/${id}`, changes)

/** All of the seats are added, or none of them. */
export const createSeats = (roomId, seats) =>
  apiClient.post(`${BASE}/${roomId}/seats/bulk`, { seats })

export const updateSeat = (roomId, seatId, changes) =>
  apiClient.patch(`${BASE}/${roomId}/seats/${seatId}`, changes)

export const deleteSeat = (roomId, seatId) =>
  apiClient.delete(`${BASE}/${roomId}/seats/${seatId}`)
