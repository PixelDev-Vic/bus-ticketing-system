// Axios instance for all calls to the backend (/api).
import axios from 'axios'
import { useAuthStore } from '../store/authStore'

const api = axios.create({ baseURL: '/api', timeout: 20000 })

// Send the login token with every request.
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

// An expired session logs the user out.
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && !err.config.url.startsWith('/auth/login')) {
      useAuthStore.getState().logout()
    }
    return Promise.reject(err)
  },
)

// Turns an Axios error into { message, fields } for forms.
export function readError(err) {
  if (!err?.response) return { message: 'Cannot reach the server. Check your connection and try again.', fields: {} }
  const data = err.response.data || {}
  return { message: data.message || 'Something went wrong.', fields: data.fields || {}, status: err.response.status }
}

export default api
