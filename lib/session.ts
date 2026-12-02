
import { SignJWT, jwtVerify } from 'jose'
import { cookies } from 'next/headers'

const secret = new TextEncoder().encode(
  process.env.SESSION_SECRET
)

const COOKIE_NAME = 'sesion_estudiante'

export async function crearSesion(estudiante: {
  id: number
  nombre: string
}) {
  const token = await new SignJWT({
    id: estudiante.id,
    nombre: estudiante.nombre
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('8h')
    .sign(secret)

  const cookieStore = await cookies()

  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 8
  })
}

export async function obtenerSesion() {
  const cookieStore = await cookies()
  const token = cookieStore.get(COOKIE_NAME)?.value

  if (!token) return null

  try {
    const { payload } = await jwtVerify(token, secret)

    return {
      id: Number(payload.id),
      nombre: String(payload.nombre)
    }
  } catch {
    return null
  }
}

export async function cerrarSesion() {
  const cookieStore = await cookies()
  cookieStore.delete(COOKIE_NAME)
}
