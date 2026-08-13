import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Menu, Moon, Sparkles, Sun, SendHorizonal, LogOut, MessageSquarePlus, LoaderCircle } from 'lucide-react'
import { authApi, chatApi } from './lib/api'
import { useSocket } from './hooks/useSocket'

const suggestedPrompts = [
  'Summarize this project briefly',
  'Draft a thoughtful reply to this email',
  'Help me plan a product launch checklist',
]

const buildChatTitle = (value) => {
  const text = String(value || '').replace(/\s+/g, ' ').trim()
  if (!text) return 'New chat'
  return text.length > 42 ? `${text.slice(0, 39)}...` : text
}

const renameChatLocally = (chatId, title, setChatsFn) => {
  if (!chatId) return

  setChatsFn((prev) => prev.map((chat) => (
    chat._id === chatId
      ? { ...chat, title: title || chat.title || 'New chat', lastActivity: new Date().toISOString() }
      : chat
  )))
}

function App() {
  const [darkMode, setDarkMode] = useState(true)
  const [authMode, setAuthMode] = useState('login')
  const [form, setForm] = useState({ firstname: '', lastname: '', email: '', password: '' })
  const [chats, setChats] = useState([])
  const [messages, setMessages] = useState([])
  const [activeChatId, setActiveChatId] = useState(null)
  const [draft, setDraft] = useState('')
  const [isAuthenticated, setIsAuthenticated] = useState(false)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [isTyping, setIsTyping] = useState(false)
  const [errorText, setErrorText] = useState('')
  const textareaRef = useRef(null)
  const bottomRef = useRef(null)

  const handleSocketResponse = useCallback((payload) => {
    const content = payload?.content?.text || payload?.content || ''
    const chatId = payload?.chat || activeChatId
    setMessages((prev) => [...prev, { _id: `${chatId}-${Date.now()}`, role: 'model', content, createdAt: new Date().toISOString() }])
    setIsTyping(false)
    setErrorText('')
    setChats((prev) => prev.map((chat) => (chat._id === chatId ? { ...chat, lastActivity: new Date().toISOString() } : chat)))
  }, [activeChatId])

  const handleSocketError = useCallback((error) => {
    setIsTyping(false)
    setErrorText(typeof error === 'string' ? error : 'Unable to reach the AI service right now.')
  }, [])

  const { socket, connected } = useSocket(isAuthenticated, {
    onResponse: handleSocketResponse,
    onError: handleSocketError,
  })

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isTyping])

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
      textareaRef.current.style.height = `${Math.min(160, textareaRef.current.scrollHeight)}px`
    }
  }, [draft])

  const loadChats = async () => {
    try {
      const response = await chatApi.getChats()
      const nextChats = response?.data?.chats || []
      setChats(nextChats)
      if (!activeChatId && nextChats[0]) {
        setActiveChatId(nextChats[0]._id)
      }
    } catch (error) {
      if (error?.response?.status === 401) {
        setIsAuthenticated(false)
        setUser(null)
      }
    }
  }

  const loadMessages = async (chatId) => {
    try {
      const response = await chatApi.getMessages(chatId)
      setMessages(response?.data?.messages || [])
    } catch (error) {
      setMessages([])
    }
  }

  useEffect(() => {
    if (!isAuthenticated) {
      return
    }

    loadChats()
  }, [isAuthenticated])

  useEffect(() => {
    if (activeChatId) {
      loadMessages(activeChatId)
    }
  }, [activeChatId])

  const onSubmit = async (event) => {
    event.preventDefault()
    if (!draft.trim() || isTyping) return

    const text = draft.trim()
    const optimisticMessage = {
      _id: `temp-${Date.now()}`,
      role: 'user',
      content: text,
      createdAt: new Date().toISOString(),
    }

    const nextChatTitle = buildChatTitle(text)

    setMessages((prev) => [...prev, optimisticMessage])
    setDraft('')
    setIsTyping(true)
    setErrorText('')

    if (!activeChatId) {
      try {
        const response = await chatApi.createChat(nextChatTitle)
        const chat = response?.data?.chat
        if (!chat?._id) {
          throw new Error('Chat was not created')
        }

        setActiveChatId(chat._id)
        setChats((prev) => [{ ...chat, title: nextChatTitle, lastActivity: new Date().toISOString() }, ...prev.filter((item) => item._id !== chat._id)])
        socket?.emit('ai-message', JSON.stringify({ chat: chat._id, content: text }))
      } catch (error) {
        setIsTyping(false)
        setErrorText('Unable to start a new conversation right now.')
      }
      return
    }

    const currentChatTitle = currentChat?.title || ''
    const shouldRenameChat = !currentChatTitle || /^(new chat|untitled chat)$/i.test(currentChatTitle)

    if (shouldRenameChat) {
      renameChatLocally(activeChatId, nextChatTitle, setChats)
      try {
        const response = await chatApi.updateChatTitle(activeChatId, nextChatTitle)
        const updatedChat = response?.data?.chat
        if (updatedChat) {
          setChats((prev) => prev.map((chat) => (chat._id === activeChatId ? { ...chat, ...updatedChat, title: updatedChat.title || nextChatTitle } : chat)))
        }
      } catch (error) {
        // Keep the UI title as the first user question even if the backend update fails.
      }
    }

    if (!socket || !connected) {
      setIsTyping(false)
      setErrorText('Realtime connection is unavailable. Please refresh and try again.')
      return
    }

    socket.emit('ai-message', JSON.stringify({ chat: activeChatId, content: text }))
  }

  const handleAuthSubmit = async (event) => {
    event.preventDefault()
    setLoading(true)
    setErrorText('')

    try {
      const response = authMode === 'login'
        ? await authApi.login({ email: form.email, password: form.password })
        : await authApi.register({ firstname: form.firstname, lastname: form.lastname, email: form.email, password: form.password })

      const userData = response?.data?.user || { email: form.email }
      setUser(userData)
      setIsAuthenticated(true)
      setSidebarOpen(false)
      setForm({ firstname: '', lastname: '', email: '', password: '' })
      await loadChats()
    } catch (error) {
      const backendMessage = error?.response?.data?.message || error?.message || 'Authentication failed.'
      setErrorText(backendMessage)
      setIsAuthenticated(false)
    } finally {
      setLoading(false)
    }
  }

  const handleLogout = async () => {
    try {
      await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:3000'}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      })
    } catch (error) {
      console.error(error)
    } finally {
      setIsAuthenticated(false)
      setUser(null)
      setChats([])
      setMessages([])
      setActiveChatId(null)
      setDraft('')
    }
  }

  const createNewChat = async () => {
    try {
      const response = await chatApi.createChat('New Chat')
      const chat = response?.data?.chat
      setChats((prev) => [chat, ...prev])
      setActiveChatId(chat?._id)
      setMessages([])
      setSidebarOpen(false)
    } catch (error) {
      setErrorText('Could not create a new chat.')
    }
  }

  const displayName = useMemo(() => {
    if (!user?.fullname) return user?.email || 'Guest'
    return `${user.fullname.firstname} ${user.fullname.lastname}`.trim()
  }, [user])

  const currentChat = chats.find((chat) => chat._id === activeChatId)

  if (!isAuthenticated) {
    return (
      <div className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(99,102,241,0.2),_transparent_40%),linear-gradient(135deg,_#020617,_#111827)] text-slate-100">
        <div className="mx-auto flex min-h-screen max-w-6xl items-center justify-center px-4 py-10">
          <div className="w-full max-w-md rounded-3xl border border-white/10 bg-slate-900/70 p-8 shadow-2xl shadow-black/30 backdrop-blur">
            <div className="mb-8 flex items-center gap-3">
              <div className="rounded-2xl bg-indigo-500/20 p-3 text-indigo-400">
                <Sparkles size={20} />
              </div>
              <div>
                <p className="text-sm uppercase tracking-[0.3em] text-slate-400">ChatBuddy</p>
                <h1 className="text-2xl font-semibold">Welcome back</h1>
              </div>
            </div>

            <form onSubmit={handleAuthSubmit} className="space-y-4">
              {authMode === 'signup' && (
                <div className="grid gap-3 sm:grid-cols-2">
                  <input className="rounded-2xl border border-white/10 bg-slate-800/70 px-4 py-3 text-sm outline-none ring-0" placeholder="First name" value={form.firstname} onChange={(event) => setForm({ ...form, firstname: event.target.value })} />
                  <input className="rounded-2xl border border-white/10 bg-slate-800/70 px-4 py-3 text-sm outline-none ring-0" placeholder="Last name" value={form.lastname} onChange={(event) => setForm({ ...form, lastname: event.target.value })} />
                </div>
              )}
              <input className="w-full rounded-2xl border border-white/10 bg-slate-800/70 px-4 py-3 text-sm outline-none ring-0" placeholder="Email address" type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
              <input className="w-full rounded-2xl border border-white/10 bg-slate-800/70 px-4 py-3 text-sm outline-none ring-0" placeholder="Password" type="password" value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
              {errorText ? <p className="text-sm text-rose-400">{errorText}</p> : null}
              <button type="submit" disabled={loading} className="w-full rounded-2xl bg-indigo-500 px-4 py-3 text-sm font-medium text-white transition hover:bg-indigo-400 disabled:opacity-70">
                {loading ? 'Please wait…' : authMode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>

            <div className="mt-6 text-center text-sm text-slate-400">
              {authMode === 'login' ? 'New here?' : 'Already have an account?'}{' '}
              <button className="font-medium text-indigo-400" onClick={() => { setAuthMode(authMode === 'login' ? 'signup' : 'login'); setErrorText('') }}>
                {authMode === 'login' ? 'Create an account' : 'Sign in'}
              </button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className={`min-h-screen ${darkMode ? 'bg-slate-950 text-slate-100' : 'bg-slate-100 text-slate-900'}`}>
      <div className="mx-auto flex h-screen max-w-7xl flex-col px-3 py-3 lg:px-4">
        <div className="flex flex-1 overflow-hidden rounded-[28px] border border-white/10 bg-slate-900/70 shadow-2xl shadow-black/20 backdrop-blur">
          <aside className={`${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} fixed inset-y-0 left-0 z-30 flex w-80 flex-col border-r border-white/10 bg-slate-950/95 p-4 transition lg:static lg:translate-x-0 lg:bg-slate-950/80`}>
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.35em] text-slate-400">ChatBuddy</p>
                <h2 className="text-lg font-semibold">Conversations</h2>
              </div>
              <button className="rounded-full border border-white/10 p-2 text-slate-400 lg:hidden" onClick={() => setSidebarOpen(false)}>
                <Menu size={18} />
              </button>
            </div>

            <button onClick={createNewChat} className="mt-5 flex items-center justify-center gap-2 rounded-2xl border border-indigo-400/30 bg-indigo-500/10 px-3 py-3 text-sm font-medium text-indigo-300 transition hover:bg-indigo-500/20">
              <MessageSquarePlus size={16} /> New chat
            </button>

            <div className="mt-5 flex-1 space-y-2 overflow-y-auto pr-1">
              {chats.map((chat) => (
                <button key={chat._id} onClick={() => { setActiveChatId(chat._id); setSidebarOpen(false) }} className={`w-full rounded-2xl p-3 text-left transition ${activeChatId === chat._id ? 'bg-slate-800/90 shadow-sm' : 'bg-slate-900/50 hover:bg-slate-800/70'}`}>
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium">{chat.title || 'Untitled chat'}</p>
                  </div>
                  <p className="mt-1 text-xs text-slate-400">{new Date(chat.lastActivity || chat.updatedAt).toLocaleString()}</p>
                </button>
              ))}
            </div>

            <div className="mt-4 border-t border-white/10 pt-4">
              <div className="mb-3 rounded-2xl bg-slate-900/70 p-3">
                <p className="text-sm font-medium">{displayName}</p>
                <p className="text-xs text-slate-400">{user?.email}</p>
              </div>
              <div className="flex items-center justify-between gap-2">
                <button onClick={() => setDarkMode((prev) => !prev)} className="flex items-center gap-2 rounded-2xl border border-white/10 px-3 py-2 text-sm text-slate-300">
                  {darkMode ? <Sun size={16} /> : <Moon size={16} />} {darkMode ? 'Light mode' : 'Dark mode'}
                </button>
                <button onClick={handleLogout} className="rounded-2xl border border-white/10 p-2 text-slate-300">
                  <LogOut size={16} />
                </button>
              </div>
            </div>
          </aside>

          {sidebarOpen ? <div className="fixed inset-0 z-20 bg-black/40 lg:hidden" onClick={() => setSidebarOpen(false)} /> : null}

          <main className="flex flex-1 flex-col">
            <header className="flex items-center justify-between border-b border-white/10 px-4 py-3 lg:px-6">
              <div className="flex items-center gap-3">
                <button className="rounded-full border border-white/10 p-2 text-slate-400 lg:hidden" onClick={() => setSidebarOpen(true)}>
                  <Menu size={18} />
                </button>
                <div className="rounded-2xl bg-indigo-500/15 p-2 text-indigo-400">
                  <Sparkles size={18} />
                </div>
                <div>
                  <h2 className="text-base font-semibold">{currentChat?.title || 'New chat'}</h2>
                  <p className="text-sm text-slate-400">{connected ? 'Connected' : 'Connecting…'}</p>
                </div>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto px-4 py-5 lg:px-6">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center rounded-[24px] border border-dashed border-white/10 bg-slate-950/40 p-8 text-center">
                  <div className="mb-4 rounded-2xl bg-indigo-500/15 p-3 text-indigo-400">
                    <Sparkles size={24} />
                  </div>
                  <h3 className="text-xl font-semibold">Start your first conversation</h3>
                  <p className="mt-2 max-w-md text-sm text-slate-400">Ask for help, brainstorm ideas, or draft content. The assistant will reply in real time.</p>
                  <div className="mt-6 flex flex-wrap justify-center gap-2">
                    {suggestedPrompts.map((prompt) => (
                      <button key={prompt} onClick={() => setDraft(prompt)} className="rounded-full border border-white/10 bg-slate-900/70 px-3 py-2 text-sm text-slate-300 transition hover:bg-slate-800">
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {messages.map((message) => (
                    <div key={message._id} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <div className={`max-w-[80%] rounded-3xl px-4 py-3 shadow-sm ${message.role === 'user' ? 'bg-indigo-500 text-white' : 'border border-white/10 bg-slate-900/80 text-slate-200'}`} title={new Date(message.createdAt || Date.now()).toLocaleString()}>
                        <div className="flex items-center gap-2 text-xs opacity-80">
                          <span>{message.role === 'user' ? 'You' : 'AI'}</span>
                          <span>•</span>
                          <span>{new Date(message.createdAt || Date.now()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}</span>
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-7">{message.content}</p>
                      </div>
                    </div>
                  ))}
                  {isTyping ? (
                    <div className="flex justify-start">
                      <div className="rounded-3xl border border-white/10 bg-slate-900/80 px-4 py-3 text-sm text-slate-300">
                        <div className="flex items-center gap-2">
                          <LoaderCircle size={16} className="animate-spin" />
                          <span>AI is typing…</span>
                        </div>
                      </div>
                    </div>
                  ) : null}
                  <div ref={bottomRef} />
                </div>
              )}
            </div>

            {errorText ? <div className="mx-4 mb-2 rounded-2xl border border-rose-400/30 bg-rose-500/10 px-4 py-3 text-sm text-rose-300 lg:mx-6">{errorText}</div> : null}

            <form onSubmit={onSubmit} className="border-t border-white/10 p-3 lg:p-4">
              <div className="rounded-[24px] border border-white/10 bg-slate-950/80 p-3 shadow-inner shadow-black/20">
                <textarea
                  ref={textareaRef}
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault()
                      onSubmit(event)
                    }
                  }}
                  placeholder="Ask ChatBuddy anything…"
                  className="max-h-40 min-h-[52px] w-full resize-none bg-transparent px-2 py-2 text-sm outline-none"
                  rows={1}
                />
                <div className="mt-2 flex items-center justify-between">
                  <p className="text-xs text-slate-500">Press Enter to send · Shift + Enter for a new line</p>
                  <button type="submit" disabled={!draft.trim() || isTyping} className="rounded-2xl bg-indigo-500 p-3 text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:opacity-60">
                    <SendHorizonal size={18} />
                  </button>
                </div>
              </div>
            </form>
          </main>
        </div>
      </div>
    </div>
  )
}

export default App
