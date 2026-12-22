import { useEffect, useState } from 'react'
import { createBrowserRouter, Link, Navigate, useLocation, useNavigate, useBlocker } from 'react-router'
import QuickCombatScreen from './screens/QuickCombatScreen'
import WelcomeScreen from './screens/WelcomeScreen'
import AuthScreen from './screens/AuthScreen'
import HomeScreen from './screens/HomeScreen'
import SavedCombatantsScreen from './screens/SavedCombatantsScreen'
import SavedCombatsScreen from './screens/SavedCombatsScreen'
import { firebaseAuth } from './auth/firebase'
import { signOut, onAuthStateChanged } from 'firebase/auth'
import { CombatantsProvider } from './combatantsContext'
import AdminScreen from './screens/AdminScreen'

function PublicScreen({ page }: { page: 'welcome' | 'auth' | 'offline' }) {
  const navigate = useNavigate()
  const location = useLocation()
  if (page === 'offline') return <QuickCombatScreen isCombatStarted={location.pathname === '/offline/combate'} onStartCombat={() => navigate('/offline/combate')} />
  if (page === 'auth') return <AuthScreen autoContinue onBack={() => navigate('/')} onContinue={() => navigate('/home', { replace: true })} />
  return <WelcomeScreen onContinueOffline={() => navigate('/offline')} onOpenAuth={() => navigate('/entrar')} />
}

function PrivateScreen({ page }: { page: 'home' | 'profile' | 'combatants' | 'combats' | 'admin' }) {
  const navigate = useNavigate()
  const [identity, setIdentity] = useState<string | null | undefined>(undefined)
  useEffect(() => onAuthStateChanged(firebaseAuth(), user => setIdentity(user?.uid ?? null)), [])
  if (identity === undefined) return <p>Carregando…</p>
  if (identity === null) return <Navigate to="/" replace />
  if (page === 'admin') return <AdminScreen key={identity} />
  if (page === 'profile') return <AuthScreen onBack={() => navigate('/home')} onContinue={() => navigate('/home')} />
  return <CombatantsProvider key={identity}>{page === 'home' ? <HomeScreen onCombatants={() => navigate('/combatentes')} onCombats={() => navigate('/combates')} onProfile={() => navigate('/perfil')} onSignOut={() => { void signOut(firebaseAuth()).then(() => navigate('/', { replace: true })) }} /> : page === 'combatants' ? <SavedCombatantsScreen onBack={() => navigate('/home')} /> : <RoutedCombats />}</CombatantsProvider>
}

function RoutedCombats() {
  const navigate = useNavigate()
  const location = useLocation()
  const id = location.pathname.match(/^\/combates\/([^/]+)/)?.[1]
  const [unsafe, setUnsafe] = useState(false)
  const blocker = useBlocker(({ currentLocation, nextLocation }) => unsafe && currentLocation.pathname !== nextLocation.pathname && !(id && (nextLocation.pathname === `/combates/${id}` || nextLocation.pathname === `/combates/${id}/combate`)))
  return <><SavedCombatsScreen onBack={() => navigate('/home')} route={{ id, running: location.pathname.endsWith('/combate'), navigate, setUnsafe }} />{blocker.state === 'blocked' && <div role="alertdialog" aria-label="Alterações não salvas"><p>Aguarde o salvamento ou resolva a falha antes de sair.</p><button onClick={() => blocker.reset()}>Permanecer</button></div>}</>
}

export function createAppRouter() {
  return createBrowserRouter([
    { path: '/', element: <PublicScreen page="welcome" /> },
    { path: '/entrar', element: <PublicScreen page="auth" /> },
    { path: '/offline', element: <PublicScreen page="offline" /> },
    { path: '/offline/combate', element: <PublicScreen page="offline" /> },
    { path: '/home', element: <PrivateScreen page="home" /> },
    { path: '/perfil', element: <PrivateScreen page="profile" /> },
    { path: '/admin', element: <PrivateScreen page="admin" /> },
    { path: '/combatentes', element: <PrivateScreen page="combatants" /> },
    { path: '/combates', element: <PrivateScreen page="combats" />, children: [
      { path: ':id', element: null }, { path: ':id/combate', element: null },
    ] },
    {
      path: '*',
      element: (
        <main className="grid min-h-svh place-items-center bg-[#160f0a] px-6 pt-16 pb-24 sm:py-24">
          <div className="max-w-xl text-center">
            <p className="font-mono text-lg font-bold tracking-widest text-[#e5be76]">404</p>
            <h1 className="mt-4 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight text-[#f5e4ba] sm:text-6xl">
              Página não encontrada
            </h1>
            <p className="mt-5 text-base leading-relaxed text-[#d6c4a2]">
              Confira o endereço ou volte ao início para continuar.
            </p>
            <Link
              to="/"
              className="mt-8 inline-flex min-h-11 items-center rounded-sm border border-[#f3d38a] bg-[#d5a951] px-5 py-2.5 font-semibold text-[#26180b] hover:bg-[#e6bb61] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#f8df9d]"
            >
              Voltar ao início
            </Link>
          </div>
        </main>
      ),
    },
  ])
}
