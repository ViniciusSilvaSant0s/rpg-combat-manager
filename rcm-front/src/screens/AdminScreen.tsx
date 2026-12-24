import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { signOut } from 'firebase/auth'
import { firebaseAuth } from '../auth/firebase'
import { api } from '../services/api'
import bugIcon from '../assets/icons/IconGodotNode/white/icon_bug.png'
import bulbIcon from '../assets/icons/IconGodotNode/white/icon_light_bulb.png'

type Detail = { title: string; description: string; type: string; createdAt: string; user: { nickname: string; id: string } }
export default function AdminScreen() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try { return localStorage.getItem('rcm.admin.theme') === 'dark' ? 'dark' : 'light' }
    catch { return 'light' }
  })
  const [type, setType] = useState('all')
  const [size, setSize] = useState(30)
  const [refresh, setRefresh] = useState(0)
  const [page, setPage] = useState(1)
  const [result, setResult] = useState<{ items: { id: string; title: string; type: 'bug' | 'improvement' }[]; total: number } | null>(null)
  const [detail, setDetail] = useState<Detail | null>(null)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [authorized, setAuthorized] = useState(false)
  const detailPanel = useRef<HTMLElement>(null)
  useEffect(() => {
    if (selectedId && window.matchMedia?.('(width < 64rem)').matches) {
      detailPanel.current?.scrollIntoView?.({ block: 'start' })
    }
  }, [selectedId])

  function denyAccess() {
    setAuthorized(false)
    setResult(null)
    setDetail(null)
    setError('Acesso negado.')
  }

  useEffect(() => {
    let active = true
    async function load() {
      setError(''); setResult(null)
      try {
        const user = firebaseAuth().currentUser
        if (!user) throw new Error('Entre na sua conta para acessar esta página.')
        const response = await api.get(`/feedback?type=${type}&page=${page}&size=${size}`, await user.getIdToken())
        if (response.status === 401) {
          if (active && firebaseAuth().currentUser === user) await signOut(firebaseAuth())
          return
        }
        if (response.status === 403) {
          if (active) denyAccess()
          return
        }
        if (!response.ok) throw new Error('Não foi possível carregar os feedbacks.')
        const data = await response.json()
        if (active) {
          setResult(data)
          setAuthorized(true)
        }
      } catch (err) { if (active) setError(err instanceof Error ? err.message : 'Erro ao carregar.') }
    }
    void load()
    return () => { active = false }
  }, [type, page, size, refresh])
  async function open(id: string) {
    setSelectedId(id)
    setDetail(null)
    setError('')
    try {
      const user = firebaseAuth().currentUser
      if (!user) throw new Error('Entre na sua conta.')
      const response = await api.get(`/feedback/${id}`, await user.getIdToken())
      if (response.status === 401) {
        if (firebaseAuth().currentUser === user) await signOut(firebaseAuth())
        return
      }
      if (response.status === 403) {
        denyAccess()
        return
      }
      if (!response.ok) throw new Error('Não foi possível carregar o feedback.')
      setDetail(await response.json())
    } catch (err) {
      setSelectedId(null)
      setError(err instanceof Error ? err.message : 'Erro ao carregar.')
    }
  }
  if (!authorized) {
    return (
      <main className="grid min-h-svh place-items-center bg-[#160f0a] px-6 pt-16 pb-24 text-[#f5e4ba] sm:py-24">
        <div className="max-w-xl text-center">
          {error ? (
            <>
              {error === 'Acesso negado.' && <p className="font-mono text-lg font-bold tracking-widest text-[#e5be76]">403</p>}
              <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight sm:text-6xl">
                {error === 'Acesso negado.' ? 'Acesso negado' : error}
              </h1>
              {error === 'Acesso negado.' && (
                <p className="mt-5 text-base leading-relaxed text-[#d6c4a2]">
                  Esta página é reservada a administradores.
                </p>
              )}
              <Link to="/home" className="mt-8 inline-flex min-h-11 items-center rounded-sm border border-[#f3d38a] bg-[#d5a951] px-5 py-2.5 font-semibold text-[#26180b] hover:bg-[#e6bb61] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8df9d]">
                Voltar ao início
              </Link>
            </>
          ) : <p role="status">Verificando acesso…</p>}
        </div>
      </main>
    )
  }
  const pages = Math.max(1, Math.ceil((result?.total ?? 0) / size))
  const focus = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'
  const control = `min-h-11 rounded-lg border border-slate-300 bg-white group-data-[theme=dark]:border-slate-600 group-data-[theme=dark]:bg-slate-800 px-3 text-sm font-medium ${focus}`
  const pager = `${control} hover:bg-slate-50 group-data-[theme=dark]:hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-45`

  return (
    <main data-theme={theme} className="group min-h-svh bg-slate-100 data-[theme=dark]:bg-slate-950 data-[theme=dark]:text-slate-100 data-[theme=dark]:scheme-dark px-4 pt-6 pb-24 text-slate-900 sm:px-8 sm:pt-10">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/home" className={`inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-semibold text-indigo-800 group-data-[theme=dark]:text-indigo-300 hover:underline ${focus}`}>
          <span aria-hidden="true">←</span> Voltar ao início
        </Link>
          <label className="flex items-center gap-2 text-sm font-medium">
            Tema
            <select className={control} value={theme} onChange={event => {
              const value = event.target.value === 'dark' ? 'dark' : 'light'
              setTheme(value)
              try { localStorage.setItem('rcm.admin.theme', value) } catch { /* Storage may be unavailable. */ }
            }}>
              <option value="light">Claro</option>
              <option value="dark">Escuro</option>
            </select>
          </label>
        </div>
        <header className="mt-4 rounded-2xl bg-indigo-950 px-6 py-8 text-white shadow-sm sm:px-10 sm:py-10">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-5xl">Feedbacks</h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-indigo-100 sm:text-base">
            Consulte os bugs e as sugestões de melhoria enviados pelos usuários.
          </p>
        </header>

        <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:items-start">
          <section aria-labelledby="feedback-list-title" className="min-w-0 rounded-2xl border border-slate-200 group-data-[theme=dark]:border-slate-700 bg-white group-data-[theme=dark]:bg-slate-900 shadow-sm">
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="feedback-list-title" className="text-xl font-semibold">Envios</h2>
                <button type="button" className={pager} disabled={!result && !error} onClick={() => setRefresh(value => value + 1)}>Atualizar</button>
                {result && <p className="text-sm text-slate-600 group-data-[theme=dark]:text-slate-300" role="status">{result.total} {result.total === 1 ? 'resultado' : 'resultados'}</p>}
              </div>
              <div className="mt-4 grid grid-cols-1 gap-3 min-[380px]:grid-cols-[minmax(0,1fr)_auto]">
                <label className="grid gap-1.5 text-sm font-medium">
                  Tipo
                  <select value={type} onChange={event => { setType(event.target.value); setPage(1) }} className={control}>
                    <option value="all">Todos</option>
                    <option value="improvement">Melhorias</option>
                    <option value="bug">Bugs</option>
                  </select>
                </label>
                <label className="grid gap-1.5 text-sm font-medium">
                  Por página
                  <select value={size} onChange={event => { setSize(Number(event.target.value)); setPage(1) }} className={control}>
                    {[10, 20, 30, 50, 100].map(value => <option key={value}>{value}</option>)}
                  </select>
                </label>
              </div>
            </div>
            {error && <p role="alert" className="mx-5 mb-4 rounded-lg bg-rose-50 px-4 py-3 text-sm text-rose-900">{error}</p>}
            {!result && !error && <p role="status" className="border-t border-slate-100 group-data-[theme=dark]:border-slate-700 p-6 text-sm text-slate-600 group-data-[theme=dark]:text-slate-300">Carregando feedbacks…</p>}
            {result && (result.items.length ? (
              <ul className="divide-y divide-slate-100 group-data-[theme=dark]:divide-slate-700 border-t border-slate-100 group-data-[theme=dark]:border-slate-700">
                {result.items.map(item => (
                  <li key={item.id}>
                    <button
                      type="button"
                      aria-pressed={selectedId === item.id}
                      disabled={selectedId !== null && detail === null}
                      onClick={() => void open(item.id)}
                      className={`flex min-h-12 w-full items-center justify-between gap-3 px-5 py-3.5 text-left text-sm font-medium hover:bg-slate-50 group-data-[theme=dark]:hover:bg-slate-700 disabled:cursor-wait aria-pressed:bg-indigo-50 aria-pressed:text-indigo-900 group-data-[theme=dark]:aria-pressed:bg-indigo-950 group-data-[theme=dark]:aria-pressed:text-indigo-100 sm:px-6 ${focus}`}
                    >
                      <span className="flex min-w-0 items-center gap-3">
                        <span className={`grid size-7 shrink-0 place-items-center rounded-md ${item.type === 'bug' ? 'bg-rose-800' : 'bg-indigo-800'}`} title={item.type === 'bug' ? 'Bug' : 'Sugestão de melhoria'}>
                          <img className="size-4" src={item.type === 'bug' ? bugIcon : bulbIcon} alt={item.type === 'bug' ? 'Bug' : 'Sugestão de melhoria'} />
                        </span>
                        <span className="min-w-0 wrap-anywhere">{item.title}</span>
                      </span>
                      <span aria-hidden="true" className="shrink-0 text-slate-500 group-data-[theme=dark]:text-slate-400">›</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : <p className="border-t border-slate-100 group-data-[theme=dark]:border-slate-700 px-5 py-10 text-center text-sm text-slate-600 group-data-[theme=dark]:text-slate-300">Nenhum feedback encontrado para este filtro.</p>)}
            {pages > 1 && (
              <nav aria-label="Paginação de feedbacks" className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 p-4 sm:px-6">
                <button type="button" className={pager} disabled={page === 1} onClick={() => setPage(page - 1)}>Anterior</button>
                <span className="text-sm text-slate-600 group-data-[theme=dark]:text-slate-300">Página {page} de {pages}</span>
                <button type="button" className={pager} disabled={page >= pages} onClick={() => setPage(page + 1)}>Próxima</button>
              </nav>
            )}
          </section>

          <section
            ref={detailPanel}
            aria-label="Detalhes do feedback"
            className={`min-w-0 rounded-2xl border border-slate-200 group-data-[theme=dark]:border-slate-700 bg-white group-data-[theme=dark]:bg-slate-900 p-5 shadow-sm sm:p-6 lg:sticky lg:top-6 ${selectedId ? 'order-first lg:order-none' : 'hidden lg:block'}`}
          >
            {detail ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${detail.type === 'bug' ? 'bg-rose-100 text-rose-900' : 'bg-indigo-100 text-indigo-900'}`}>
                    {detail.type === 'bug' ? 'Bug' : 'Sugestão de melhoria'}
                  </span>
                  <button type="button" className={pager} onClick={() => { setDetail(null); setSelectedId(null) }}>Fechar detalhes</button>
                </div>
                <h2 className="mt-4 wrap-anywhere text-2xl font-semibold tracking-tight">{detail.title}</h2>
                <p className="mt-2 wrap-anywhere text-sm text-slate-600 group-data-[theme=dark]:text-slate-300">
                  {detail.user.nickname} · <time dateTime={detail.createdAt}>{new Date(detail.createdAt).toLocaleString('pt-BR')}</time>
                </p>
                <p className="mt-5 border-t border-slate-200 pt-5 wrap-anywhere whitespace-pre-wrap leading-relaxed text-slate-800 group-data-[theme=dark]:text-slate-200">{detail.description}</p>
              </>
            ) : selectedId ? (
              <p role="status" className="text-sm text-slate-600 group-data-[theme=dark]:text-slate-300">Carregando detalhes…</p>
            ) : (
              <p className="py-8 text-center text-sm text-slate-600 group-data-[theme=dark]:text-slate-300">Selecione um título para ler o feedback.</p>
            )}
          </section>
        </div>
      </div>
    </main>
  )
}
