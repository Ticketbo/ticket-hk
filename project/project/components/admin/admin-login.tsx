'use client'

import { useActionState } from 'react'
import { Loader2, Lock } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { login, type ActionResult } from '@/app/admin/actions'

export function AdminLogin() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(login, { ok: false })
  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <form action={action} className="flex w-full max-w-sm flex-col gap-5 rounded-2xl border border-border p-6">
        <div className="flex flex-col items-center gap-2 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-muted">
            <Lock className="size-5" aria-hidden />
          </span>
          <h1 className="text-lg font-bold">店主管理後台</h1>
          <p className="text-sm text-muted-foreground">請輸入管理密碼</p>
        </div>
        <div className="flex flex-col gap-2">
          <Label htmlFor="password">密碼</Label>
          <Input id="password" name="password" type="password" required autoComplete="current-password" className="h-11" />
        </div>
        {state.error && (
          <p role="alert" className="text-sm text-destructive">
            {state.error}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="flex h-11 items-center justify-center gap-2 rounded-xl bg-primary font-semibold text-primary-foreground disabled:opacity-60"
        >
          {pending && <Loader2 className="size-4 animate-spin" aria-hidden />}
          登入
        </button>
      </form>
    </main>
  )
}
