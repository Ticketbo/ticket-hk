import 'server-only'
import { createHash, createHmac, timingSafeEqual } from 'node:crypto'
import { cookies } from 'next/headers'

const COOKIE_NAME = 'hkticket_admin'
const SESSION_SECONDS = 60 * 60 * 12

function secret() {
  const password = process.env.ADMIN_PASSWORD
  if (!password) return null
  return createHash('sha256').update(`hkticket-admin:${password}`).digest()
}

function sign(payload: string, key: Buffer) {
  return createHmac('sha256', key).update(payload).digest('hex')
}

function safeEqual(a: string, b: string) {
  const ab = createHash('sha256').update(a).digest()
  const bb = createHash('sha256').update(b).digest()
  return timingSafeEqual(ab, bb)
}

export function checkPassword(input: string) {
  const password = process.env.ADMIN_PASSWORD
  if (!password) return false
  return safeEqual(input, password)
}

export async function createAdminSession() {
  const key = secret()
  if (!key) throw new Error('ADMIN_PASSWORD is not configured')
  const exp = Math.floor(Date.now() / 1000) + SESSION_SECONDS
  const value = `${exp}.${sign(String(exp), key)}`
  const store = await cookies()
  store.set(COOKIE_NAME, value, {
    httpOnly: true,
    secure: true,
    sameSite: 'none',
    path: '/',
    maxAge: SESSION_SECONDS,
  })
}

export async function clearAdminSession() {
  const store = await cookies()
  store.delete(COOKIE_NAME)
}

export async function isAdmin() {
  const key = secret()
  if (!key) return false
  const store = await cookies()
  const value = store.get(COOKIE_NAME)?.value
  if (!value) return false
  const [exp, sig] = value.split('.')
  if (!exp || !sig || !/^\d+$/.test(exp)) return false
  if (Number(exp) < Math.floor(Date.now() / 1000)) return false
  return safeEqual(sig, sign(exp, key))
}

export async function requireAdmin() {
  if (!(await isAdmin())) throw new Error('UNAUTHORIZED')
}
