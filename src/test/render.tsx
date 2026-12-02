import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { SessionProvider } from '../state/session'
import { SettingsProvider } from '../state/settings'
import { ToastProvider } from '../state/toasts'

export function renderAt(path: string, routes: Record<string, ReactElement>) {
  return render(
    <SettingsProvider>
      <SessionProvider>
        <ToastProvider>
          <MemoryRouter initialEntries={[path]}>
            <Routes>
              {Object.entries(routes).map(([routePath, element]) => (
                <Route key={routePath} path={routePath} element={element} />
              ))}
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </SessionProvider>
    </SettingsProvider>,
  )
}
