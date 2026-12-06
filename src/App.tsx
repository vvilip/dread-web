import { LayoutGroup, MotionConfig } from 'motion/react'
import type { ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes } from 'react-router'
import { ConnectPage } from './pages/ConnectPage'
import { FriendLibraryPage } from './pages/FriendLibraryPage'
import { FriendsPage } from './pages/FriendsPage'
import { LibraryPage } from './pages/LibraryPage'
import { QuotesPage } from './pages/QuotesPage'
import { ReaderPage } from './pages/ReaderPage'
import { StatsPage } from './pages/StatsPage'
import { SessionProvider, useSession } from './state/session'
import { SettingsProvider } from './state/settings'
import { ToastProvider } from './state/toasts'

function RequireSession({ children }: { children: ReactNode }) {
  const { session } = useSession()
  return session ? children : <Navigate to="/connect" replace />
}

function GuestOnly({ children }: { children: ReactNode }) {
  const { session } = useSession()
  return session ? <Navigate to="/" replace /> : children
}

export default function App() {
  return (
    <SettingsProvider>
      <SessionProvider>
        <ToastProvider>
          <MotionConfig reducedMotion="user">
            <BrowserRouter>
              <LayoutGroup>
                <Routes>
                  <Route
                    path="/connect"
                    element={
                      <GuestOnly>
                        <ConnectPage />
                      </GuestOnly>
                    }
                  />
                  <Route
                    path="/"
                    element={
                      <RequireSession>
                        <LibraryPage />
                      </RequireSession>
                    }
                  />
                  <Route
                    path="/read/:id"
                    element={
                      <RequireSession>
                        <ReaderPage />
                      </RequireSession>
                    }
                  />
                  <Route
                    path="/stats"
                    element={
                      <RequireSession>
                        <StatsPage />
                      </RequireSession>
                    }
                  />
                  <Route
                    path="/quotes"
                    element={
                      <RequireSession>
                        <QuotesPage />
                      </RequireSession>
                    }
                  />
                  <Route
                    path="/friends"
                    element={
                      <RequireSession>
                        <FriendsPage />
                      </RequireSession>
                    }
                  />
                  <Route
                    path="/friends/:userId"
                    element={
                      <RequireSession>
                        <FriendLibraryPage />
                      </RequireSession>
                    }
                  />
                  <Route path="*" element={<Navigate to="/" replace />} />
                </Routes>
              </LayoutGroup>
            </BrowserRouter>
          </MotionConfig>
        </ToastProvider>
      </SessionProvider>
    </SettingsProvider>
  )
}
