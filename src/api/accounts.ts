import { queryOptions } from '@tanstack/react-query'
import type { components } from './schema.generated'
import { isStatus, request } from './client'

type Schemas = components['schemas']
export type Account = Schemas['AccountRead']
export type Units = Account['units']

function post<T>(path: string, body?: unknown) {
  return request<T>(`/auth/${path}`, { method: 'POST', body })
}

export const accountQuery = queryOptions({
  queryKey: ['account'],
  queryFn: async ({ signal }): Promise<Account | null> => {
    try {
      return await request<Account>('/auth/me', { signal })
    } catch (error) {
      if (isStatus(error, 401)) return null
      throw error
    }
  },
  staleTime: 30_000,
})

export const accounts = {
  login: (body: Schemas['LoginInput']) => post<void>('login', body),
  register: (body: Schemas['RegistrationInput']) => post<Schemas['Message']>('register', body),
  logout: () => post<void>('logout'),
  update: (body: Schemas['AccountUpdate']) => request<Account>('/auth/me', { method: 'PATCH', body }),
  requestReset: (body: Schemas['EmailInput']) => post<Schemas['Message']>('password-reset/request', body),
  reset: (body: Schemas['PasswordResetInput']) => post<void>('password-reset/confirm', body),
  requestVerification: (body: Schemas['EmailInput']) => post<Schemas['Message']>('email-verification/request', body),
  verify: (body: Schemas['TokenInput']) => post<void>('email-verification/confirm', body),
}
