import axios from 'axios'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || 'http://localhost:3000',
  withCredentials: true,
})

export const authApi = {
  register: (payload) => api.post('/auth/register', payload),
  login: (payload) => api.post('/auth/login', payload),
}

export const chatApi = {
  getChats: () => api.get('/chat'),
  createChat: (title) => api.post('/chat', { title }),
  getMessages: (chatId) => api.get(`/chat/${chatId}`),
  updateChatTitle: (chatId, title) => api.patch(`/chat/${chatId}`, { title }),
}

export default api
