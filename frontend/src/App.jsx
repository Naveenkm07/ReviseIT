import { useCallback, useEffect, useMemo, useState } from 'react'
import './App.css'

const API_BASE = import.meta.env.VITE_API_BASE ?? 'http://localhost:5000/api'
const emptyAuthForm = { username: '', email: '', password: '' }
const emptyNoteForm = { title: '', content: '' }

function App() {
  const [auth, setAuth] = useState(() => {
    const stored = localStorage.getItem('reviseit_auth')
    return stored ? JSON.parse(stored) : null
  })
  const [authMode, setAuthMode] = useState('login')
  const [authForm, setAuthForm] = useState(emptyAuthForm)
  const [noteForm, setNoteForm] = useState(emptyNoteForm)
  const [notes, setNotes] = useState([])
  const [activeNoteId, setActiveNoteId] = useState(null)
  const [notesLoading, setNotesLoading] = useState(false)
  const [actionLoading, setActionLoading] = useState(false)
  const [status, setStatus] = useState(null)

  useEffect(() => {
    if (auth) {
      localStorage.setItem('reviseit_auth', JSON.stringify(auth))
    } else {
      localStorage.removeItem('reviseit_auth')
      setNotes([])
      setActiveNoteId(null)
    }
  }, [auth])

  const headers = useMemo(() => {
    const base = { 'Content-Type': 'application/json' }
    return auth?.token
      ? { ...base, Authorization: `Bearer ${auth.token}` }
      : base
  }, [auth?.token])

  const loadNotes = useCallback(
    async (options = {}) => {
      if (!auth?.token) return
      setNotesLoading(true)
      try {
        const res = await fetch(`${API_BASE}/notes`, { headers })
        const data = await res.json()
        if (!res.ok) throw new Error(data.message || 'Unable to load notes')
        setNotes(data)
        setActiveNoteId(prev => {
          if (!data.length) return null
          if (options.selectFirst) return data[0]._id
          if (prev && data.some(note => note._id === prev)) return prev
          return data[0]._id
        })
      } catch (error) {
        setStatus({ type: 'error', message: error.message })
      } finally {
        setNotesLoading(false)
      }
    },
    [auth?.token, headers]
  )

  useEffect(() => {
    if (auth?.token) {
      loadNotes({ selectFirst: true })
    }
  }, [auth?.token, loadNotes])

  const activeNote = notes.find(note => note._id === activeNoteId)

  const handleAuthSubmit = async event => {
    event.preventDefault()
    const endpoint = authMode === 'login' ? 'login' : 'register'
    const payload =
      authMode === 'login'
        ? {
            email: authForm.email.trim(),
            password: authForm.password,
          }
        : {
            username: authForm.username.trim(),
            email: authForm.email.trim(),
            password: authForm.password,
          }

    try {
      setStatus({
        type: 'info',
        message:
          authMode === 'login'
            ? 'Signing you in...'
            : 'Creating your workspace...',
      })

      const res = await fetch(`${API_BASE}/auth/${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Request failed')

      setAuth(data)
      setAuthForm(emptyAuthForm)
      setStatus({ type: 'success', message: `Welcome back, ${data.username}!` })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    }
  }

  const handleNoteSubmit = async event => {
    event.preventDefault()
    if (!noteForm.title.trim() || !noteForm.content.trim()) {
      setStatus({ type: 'error', message: 'Title and content are required.' })
      return
    }
    try {
      setActionLoading(true)
      const res = await fetch(`${API_BASE}/notes`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          title: noteForm.title.trim(),
          content: noteForm.content.trim(),
        }),
      })
      const created = await res.json()
      if (!res.ok) throw new Error(created.message || 'Could not save note')
      setNoteForm(emptyNoteForm)
      setStatus({ type: 'success', message: 'Note stored successfully.' })
      await loadNotes()
      setActiveNoteId(created._id)
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setActionLoading(false)
    }
  }

  const handleDeleteNote = async id => {
    if (!window.confirm('Delete this note permanently?')) return
    try {
      setActionLoading(true)
      const res = await fetch(`${API_BASE}/notes/${id}`, {
        method: 'DELETE',
        headers,
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.message || 'Unable to delete note')
      setStatus({ type: 'success', message: data.message })
      await loadNotes({ selectFirst: true })
    } catch (error) {
      setStatus({ type: 'error', message: error.message })
    } finally {
      setActionLoading(false)
    }
  }

  const logout = () => {
    setAuth(null)
    setStatus({ type: 'info', message: 'Signed out.' })
  }

  const statusClass =
    status?.type === 'error'
      ? 'status error'
      : status?.type === 'success'
        ? 'status success'
        : 'status info'

  return (
    <main className="app-shell">
      <header className="hero">
        <div>
          <p className="eyebrow">ReviseIT</p>
          <h1>Study smarter, not longer.</h1>
          <p className="subtitle">
            Capture notes, generate quizzes, and keep your revision progress in
            sync with the secure backend you already have running.
          </p>
        </div>
        {auth ? (
          <div className="user-pill">
            <span>{auth.username}</span>
            <button type="button" onClick={logout}>
              Sign out
            </button>
          </div>
        ) : null}
      </header>

      {status?.message ? (
        <div className={statusClass}>{status.message}</div>
      ) : null}

      {auth ? (
        <section className="workspace">
          <div className="column">
            <div className="panel-header">
              <h2>Your notes</h2>
              <button
                className="ghost"
                type="button"
                onClick={() => loadNotes({ selectFirst: true })}
                disabled={notesLoading}
              >
                Refresh
              </button>
            </div>
            <div className="panel">
              {notesLoading ? (
                <p className="muted">Loading notes...</p>
              ) : notes.length === 0 ? (
                <p className="muted">
                  No notes yet. Create your first one using the form on the
                  right.
                </p>
              ) : (
                <ul className="note-list">
                  {notes.map(note => (
                    <li key={note._id}>
                      <button
                        type="button"
                        className={
                          note._id === activeNoteId ? 'note active' : 'note'
                        }
                        onClick={() => setActiveNoteId(note._id)}
                      >
                        <strong>{note.title}</strong>
                        <span>
                          {new Date(note.createdAt ?? Date.now()).toLocaleString()}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>

          <div className="column">
            <div className="panel">
              <h2>Add a note</h2>
              <form className="stack" onSubmit={handleNoteSubmit}>
                <label>
                  Title
                  <input
                    type="text"
                    value={noteForm.title}
                    onChange={event =>
                      setNoteForm({ ...noteForm, title: event.target.value })
                    }
                    placeholder="Arrays & pointers recap"
                  />
                </label>
                <label>
                  Content
                  <textarea
                    rows={6}
                    value={noteForm.content}
                    onChange={event =>
                      setNoteForm({ ...noteForm, content: event.target.value })
                    }
                    placeholder="Key takeaways, bullet points, or paste a summary..."
                  />
                </label>
                <button type="submit" disabled={actionLoading}>
                  {actionLoading ? 'Saving...' : 'Save note'}
                </button>
              </form>
            </div>

            <div className="panel">
              <div className="panel-header">
                <h2>Preview</h2>
                {activeNote ? (
                  <button
                    type="button"
                    className="danger"
                    onClick={() => handleDeleteNote(activeNote._id)}
                    disabled={actionLoading}
                  >
                    Delete note
                  </button>
                ) : null}
              </div>
              {activeNote ? (
                <article className="note-preview">
                  <h3>{activeNote.title}</h3>
                  <p className="muted">
                    Updated {new Date(activeNote.updatedAt).toLocaleString()}
                  </p>
                  <p>{activeNote.content}</p>
                </article>
              ) : (
                <p className="muted">Select a note to see the details.</p>
              )}
            </div>
          </div>
        </section>
      ) : (
        <section className="auth-grid">
          <article className="panel">
            <p className="eyebrow">Step 1</p>
            <h2>{authMode === 'login' ? 'Sign in' : 'Create an account'}</h2>
            <p className="muted">
              Use the same credentials you configured in the backend or seeded
              via the database script.
            </p>
            <form className="stack" onSubmit={handleAuthSubmit}>
              {authMode === 'register' ? (
                <label>
                  Username
                  <input
                    type="text"
                    required
                    value={authForm.username}
                    onChange={event =>
                      setAuthForm({ ...authForm, username: event.target.value })
                    }
                    placeholder="reviseit_pro"
                  />
                </label>
              ) : null}
              <label>
                Email
                <input
                  type="email"
                  required
                  value={authForm.email}
                  onChange={event =>
                    setAuthForm({ ...authForm, email: event.target.value })
                  }
                  placeholder="you@example.com"
                />
              </label>
              <label>
                Password
                <input
                  type="password"
                  required
                  value={authForm.password}
                  onChange={event =>
                    setAuthForm({ ...authForm, password: event.target.value })
                  }
                  placeholder="••••••••"
                />
              </label>
              <button type="submit">
                {authMode === 'login' ? 'Sign in' : 'Create account'}
              </button>
            </form>
          </article>

          <article className="panel outline">
            <h3>First time here?</h3>
            <p className="muted">
              Switch between login and registration. Your session stays encrypted
              in local storage until you sign out.
            </p>
            <div className="toggle">
              <span>Currently: {authMode}</span>
              <button
                type="button"
                className="ghost"
                onClick={() =>
                  setAuthMode(current => (current === 'login' ? 'register' : 'login'))
                }
              >
                Switch to {authMode === 'login' ? 'register' : 'login'}
              </button>
            </div>
          </article>
        </section>
      )}
    </main>
  )
}

export default App
