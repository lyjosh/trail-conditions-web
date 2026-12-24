import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, LogOut } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { accounts, accountQuery, type Units } from '../../api/accounts'
import { ApiError, errorMessage } from '../../api/client'
import { Button, Card, Field, Status } from '../../components/ui'
import { postLoginPath } from './access'

const passwordLimits = { minLength: 15, maxLength: 128, autoComplete: 'new-password' } as const

function textValue(form: FormData, key: string) {
  return String(form.get(key) ?? '')
}

function submit(event: FormEvent<HTMLFormElement>) {
  event.preventDefault()
  return new FormData(event.currentTarget)
}

function AccountPage({ title, children }: { title: string; children: ReactNode }) {
  return <div className="page account-page"><Card><h1>{title}</h1>{children}</Card></div>
}

function FormError({ error }: { error: unknown }) {
  return error ? <Status kind="error">{errorMessage(error)}</Status> : null
}

function EmailField({ defaultValue }: { defaultValue?: string }) {
  return <Field label="Email"><input className="control" type="email" name="email" autoComplete="email" required defaultValue={defaultValue} /></Field>
}

function PasswordField({ isNew = false }: { isNew?: boolean }) {
  return (
    <Field label={isNew ? 'New password' : 'Password'} hint={isNew ? 'Use at least 15 characters.' : undefined}>
      <input className="control" name="password" type="password" required
        {...(isNew ? passwordLimits : { maxLength: 128, autoComplete: 'current-password' })}
      />
    </Field>
  )
}

function LoginForm({ onSuccess }: { onSuccess?: () => void }) {
  const queryClient = useQueryClient()
  const login = useMutation({
    mutationFn: async (data: { email: string; password: string }) => {
      await accounts.login(data)
      await queryClient.cancelQueries({ queryKey: accountQuery.queryKey })
      const user = await queryClient.fetchQuery({ ...accountQuery, staleTime: 0, retry: false })
      if (!user) throw new ApiError('The browser did not retain your session. Check that cookies are enabled.', 401)
    },
    onSuccess,
  })

  return (
    <form className="form-stack" onSubmit={(event) => {
      const form = submit(event)
      login.mutate({ email: textValue(form, 'email').trim(), password: textValue(form, 'password') })
    }}>
      <EmailField />
      <PasswordField />
      <FormError error={login.error} />
      <Button type="submit" disabled={login.isPending}>{login.isPending ? 'Signing in…' : 'Sign in'} <ArrowRight size={16} aria-hidden /></Button>
    </form>
  )
}

export function LoginPage() {
  const location = useLocation()
  const navigate = useNavigate()
  return (
    <AccountPage title="Sign in">
      <LoginForm onSuccess={() => navigate(postLoginPath(location.state), { replace: true })} />
      <div className="account-links">
        <Link to="/reset-password">Forgot password?</Link>
        <Link to="/register">Create an account</Link>
      </div>
    </AccountPage>
  )
}

export function RegisterPage() {
  const registration = useMutation({ mutationFn: accounts.register })
  return (
    <AccountPage title="Create an account">
      {registration.isSuccess ? (
        <div className="form-stack">
          <Status>Registration request accepted. You can sign in and check your inbox for a verification link.</Status>
          <Link className="source-link" to="/login">Continue to sign in</Link>
        </div>
      ) : (
        <form className="form-stack" onSubmit={(event) => {
          const form = submit(event)
          registration.mutate({ email: textValue(form, 'email').trim(), password: textValue(form, 'password') })
        }}>
          <EmailField />
          <PasswordField isNew />
          <FormError error={registration.error} />
          <Button type="submit" disabled={registration.isPending}>Create account</Button>
          <Link className="source-link" to="/login">Already registered? Sign in</Link>
        </form>
      )}
    </AccountPage>
  )
}

function useLinkToken() {
  const { hash, pathname, search } = useLocation()
  const navigate = useNavigate()
  const [token] = useState(() => new URLSearchParams(hash.slice(1)).get('token'))
  useEffect(() => {
    if (hash) void navigate({ pathname, search, hash: '' }, { replace: true })
  }, [hash, pathname, search, navigate])
  return token
}

function EmailRequestForm({ reset }: { reset: boolean }) {
  const mutation = useMutation({ mutationFn: reset ? accounts.requestReset : accounts.requestVerification })
  return (
    <form className="form-stack" onSubmit={(event) => {
      mutation.mutate({ email: textValue(submit(event), 'email').trim() })
    }}>
      <EmailField />
      {mutation.isSuccess && <Status>If the address is eligible, a link will arrive by email.</Status>}
      <FormError error={mutation.error} />
      <Button type="submit" disabled={mutation.isPending}>{reset ? 'Send reset link' : 'Send verification link'}</Button>
    </form>
  )
}

export function ResetPasswordPage() {
  const token = useLinkToken()
  const queryClient = useQueryClient()
  const reset = useMutation({
    mutationFn: (password: string) => accounts.reset({ token: token ?? '', password }),
    onSuccess: () => queryClient.setQueryData(accountQuery.queryKey, null),
  })
  return (
    <AccountPage title="Reset password">
      {reset.isSuccess ? <div className="form-stack"><Status>Password updated.</Status><Link to="/login" className="source-link">Sign in</Link></div>
        : token ? (
          <form className="form-stack" onSubmit={(event) => reset.mutate(textValue(submit(event), 'password'))}>
            <PasswordField isNew />
            <FormError error={reset.error} />
            <Button type="submit" disabled={reset.isPending}>Update password</Button>
          </form>
        ) : <EmailRequestForm reset />}
    </AccountPage>
  )
}

export function VerifyEmailPage() {
  const token = useLinkToken()
  const account = useQuery(accountQuery)
  const client = useQueryClient()
  const verification = useMutation({
    mutationFn: () => accounts.verify({ token: token ?? '' }),
    onSuccess: () => client.invalidateQueries({ queryKey: accountQuery.queryKey }),
  })
  return (
    <AccountPage title="Verify email">
      {token ? <div className="form-stack">
        {verification.isSuccess ? <Status>Email verified.</Status>
          : account.isPending ? <Status>Checking your account…</Status>
          : account.error ? <><FormError error={account.error} /><Button onClick={() => void account.refetch()}>Try again</Button></>
          : account.data ? <>
            <p>Confirm verification for {account.data.email}.</p>
            <FormError error={verification.error} />
            <Button disabled={verification.isPending} onClick={() => verification.mutate()}>Verify email</Button>
          </> : <><p>Sign in to the account that received this link.</p><LoginForm /></>}
        <Link className="source-link" to="/settings">Account settings</Link>
      </div> : <EmailRequestForm reset={false} />}
    </AccountPage>
  )
}

export function SettingsPage() {
  const { data: account } = useQuery(accountQuery)
  const client = useQueryClient()
  const navigate = useNavigate()
  const update = useMutation({
    mutationFn: accounts.update,
    onSuccess: (data) => client.setQueryData(accountQuery.queryKey, data),
  })
  const logout = useMutation({
    mutationFn: accounts.logout,
    onSuccess: async () => {
      await client.cancelQueries({ queryKey: accountQuery.queryKey })
      client.setQueryData(accountQuery.queryKey, null)
      void navigate('/', { replace: true })
    },
  })
  const resend = useMutation({ mutationFn: accounts.requestVerification })
  if (!account) return null

  return (
    <AccountPage title="Account settings">
      <form className="form-stack" onSubmit={(event) => {
        const form = submit(event)
        update.mutate({ display_name: textValue(form, 'name').trim() || null, units: textValue(form, 'units') as Units })
      }}>
        <Field label="Email"><input className="control" type="email" readOnly value={account.email} /></Field>
        <Field label="Display name"><input className="control" name="name" defaultValue={account.display_name ?? ''} maxLength={80} /></Field>
        <Field label="Distance and elevation">
          <select className="control" name="units" defaultValue={account.units}>
            <option value="imperial">Miles and feet</option><option value="metric">Kilometers and meters</option>
          </select>
        </Field>
        <FormError error={update.error} />
        {update.isSuccess && <Status>Preferences saved.</Status>}
        <Button type="submit" disabled={update.isPending}>Save settings</Button>
      </form>
      {!account.email_verified_at && <div className="settings-actions">
        <Button tone="secondary" disabled={resend.isPending} onClick={() => resend.mutate({ email: account.email })}>
          Send verification link
        </Button>
        <FormError error={resend.error} />
        {resend.isSuccess && <Status>If the address is eligible, a link will arrive by email.</Status>}
      </div>}
      <div className="settings-actions">
        <Button tone="plain" disabled={logout.isPending} onClick={() => logout.mutate()}>
          <LogOut size={17} aria-hidden /> Sign out
        </Button>
        <FormError error={logout.error} />
      </div>
    </AccountPage>
  )
}
