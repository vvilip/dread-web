import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { http, HttpResponse } from 'msw'
import { describe, expect, it } from 'vitest'
import { loadSession } from '../lib/session'
import { renderAt } from '../test/render'
import { BASE, server, setupMockServer } from '../test/server'
import { ConnectPage } from './ConnectPage'

setupMockServer()

function info(registrationOpen: boolean, registrationRequiresCode = false) {
  return http.get(`${BASE}/api/info`, () =>
    HttpResponse.json({
      name: 'dread',
      version: '1.0.0',
      registrationOpen,
      registrationRequiresCode,
    }),
  )
}

function renderConnect() {
  return renderAt('/connect', {
    '/connect': <ConnectPage />,
    '/': <p>library home</p>,
  })
}

describe('ConnectPage', () => {
  it('signs in, stores the session and opens the library', async () => {
    server.use(
      info(false),
      http.post(`${BASE}/api/auth/login`, () =>
        HttpResponse.json({ token: 'T1', user: { id: 'u1', username: 'phil' } }),
      ),
    )
    renderConnect()
    await userEvent.type(screen.getByLabelText('Username'), 'phil')
    await userEvent.type(screen.getByLabelText('Password'), 'secret123')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByText('library home')).toBeInTheDocument()
    expect(loadSession()).toMatchObject({ token: 'T1', user: { username: 'phil' } })
  })

  it('shows the server message when sign-in fails', async () => {
    server.use(
      info(false),
      http.post(`${BASE}/api/auth/login`, () =>
        HttpResponse.json({ error: 'Wrong username or password' }, { status: 401 }),
      ),
    )
    renderConnect()
    await userEvent.type(screen.getByLabelText('Username'), 'phil')
    await userEvent.type(screen.getByLabelText('Password'), 'nope-nope')
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong username or password')
    expect(loadSession()).toBeNull()
  })

  it('offers account creation only when the server allows it', async () => {
    server.use(info(false))
    const { unmount } = renderConnect()
    await waitFor(() => expect(screen.getByText(/dread 1\.0\.0/)).toBeInTheDocument())
    expect(screen.queryByRole('button', { name: 'Create an account' })).not.toBeInTheDocument()
    unmount()

    server.use(info(true))
    renderConnect()
    expect(await screen.findByRole('button', { name: 'Create an account' })).toBeInTheDocument()
  })

  it('registers a new account', async () => {
    server.use(
      info(true),
      http.post(`${BASE}/api/auth/register`, async ({ request }) => {
        expect(await request.json()).toEqual({ username: 'new_reader', password: 'longpassword' })
        return HttpResponse.json(
          { token: 'T2', user: { id: 'u2', username: 'new_reader' } },
          { status: 201 },
        )
      }),
    )
    renderConnect()
    await userEvent.click(await screen.findByRole('button', { name: 'Create an account' }))
    await userEvent.type(screen.getByLabelText('Username'), 'new_reader')
    await userEvent.type(screen.getByLabelText('Password'), 'longpassword')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('library home')).toBeInTheDocument()
    expect(loadSession()?.token).toBe('T2')
  })

  it('asks for the invite code when the server requires one', async () => {
    server.use(
      info(true, true),
      http.post(`${BASE}/api/auth/register`, async ({ request }) => {
        expect(await request.json()).toEqual({
          username: 'friend',
          password: 'longpassword',
          registrationCode: 'let-me-in',
        })
        return HttpResponse.json(
          { token: 'T3', user: { id: 'u3', username: 'friend' } },
          { status: 201 },
        )
      }),
    )
    renderConnect()
    await userEvent.click(await screen.findByRole('button', { name: 'Create an account' }))
    await userEvent.type(screen.getByLabelText('Username'), 'friend')
    await userEvent.type(screen.getByLabelText('Password'), 'longpassword')
    await userEvent.type(screen.getByLabelText('Invite code'), 'let-me-in')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByText('library home')).toBeInTheDocument()
  })

  it('explains that sign-ups are closed', async () => {
    server.use(info(false))
    renderConnect()
    expect(await screen.findByText(/New accounts are closed on this server/)).toBeInTheDocument()
  })

  it('blocks a too-short password before calling the server', async () => {
    server.use(info(true))
    renderConnect()
    await userEvent.click(await screen.findByRole('button', { name: 'Create an account' }))
    await userEvent.type(screen.getByLabelText('Username'), 'reader')
    await userEvent.type(screen.getByLabelText('Password'), 'short')
    await userEvent.click(screen.getByRole('button', { name: 'Create account' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('at least 8 characters')
  })

  it('explains when no server answers', async () => {
    server.use(http.get(`${BASE}/api/info`, () => HttpResponse.error()))
    renderConnect()
    expect(await screen.findByText(/No dread server answered/)).toBeInTheDocument()
  })
})
