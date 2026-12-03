
import { NextResponse } from 'next/server'
import { cerrarSesion } from '@/lib/session'

export async function POST(request: Request) {
  await cerrarSesion()

  return NextResponse.redirect(new URL('/', request.url), 303)
}
