

import { NextResponse } from 'next/server'
import { obtenerSesion } from '@/lib/session'

export async function GET() {
  const estudiante = await obtenerSesion()

  if (!estudiante) {
    return NextResponse.json({
      autenticado: false
    }, { status: 401 })
  }

  return NextResponse.json({
    autenticado: true,
    estudiante: {
      id: estudiante.id,
      nombre: estudiante.nombre
    }
  })
}
