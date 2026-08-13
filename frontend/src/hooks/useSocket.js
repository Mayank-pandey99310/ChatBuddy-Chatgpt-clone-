import { useEffect, useRef, useState } from 'react'
import { io } from 'socket.io-client'

const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

export function useSocket(enabled = true, handlers = {}) {
  const { onResponse, onError } = handlers
  const responseHandlerRef = useRef(onResponse)
  const errorHandlerRef = useRef(onError)
  const [socket, setSocket] = useState(null)
  const [connected, setConnected] = useState(false)
  const [connectionError, setConnectionError] = useState('')

  useEffect(() => {
    responseHandlerRef.current = onResponse
    errorHandlerRef.current = onError
  }, [onResponse, onError])

  useEffect(() => {
    if (!enabled) {
      setSocket(null)
      setConnected(false)
      return undefined
    }

    const instance = io(SOCKET_URL, {
      withCredentials: true,
      transports: ['websocket'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
    })

    const handleResponse = (payload) => {
      responseHandlerRef.current?.(payload)
    }

    const handleError = (error) => {
      errorHandlerRef.current?.(error)
    }

    instance.on('connect', () => {
      setConnected(true)
      setConnectionError('')
    })

    instance.on('disconnect', () => {
      setConnected(false)
    })

    instance.on('connect_error', () => {
      setConnected(false)
      setConnectionError('Realtime connection unavailable')
    })

    instance.on('ai-responce', handleResponse)
    instance.on('error', handleError)

    setSocket(instance)

    return () => {
      instance.off('ai-responce', handleResponse)
      instance.off('error', handleError)
      instance.disconnect()
    }
  }, [enabled])

  return { socket, connected, connectionError }
}
