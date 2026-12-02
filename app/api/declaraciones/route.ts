
import { NextResponse } from 'next/server'
import { obtenerSesion } from '@/lib/session'
import { supabaseAdmin } from '@/lib/supabase-admin'

export async function GET() {
  try {
    // Verificar la sesión del estudiante
    const estudiante = await obtenerSesion()

    if (!estudiante) {
      return NextResponse.json(
        { mensaje: 'Debes iniciar sesión.' },
        { status: 401 }
      )
    }

    // Consultar la siguiente declaración pendiente
    const { data, error } = await supabaseAdmin
      .from('Asignaciones')
      .select(`
        id,
        orden,
        estado,
        Declaraciones (
          id,
          codigo,
          tema,
          declaracion,
          dificultad,
          nivel_dificultad
        )
      `)
      .eq('estudiante_id', estudiante.id)
      .eq('estado', 'pendiente')
      .order('orden', { ascending: true })
      .limit(1)
      .maybeSingle()

    if (error) {
      console.error('ERROR SUPABASE DECLARACIONES:', error)

      return NextResponse.json(
        {
          mensaje: 'No fue posible consultar las declaraciones.',
          detalle: error.message,
          codigo: error.code
        },
        { status: 500 }
      )
    }

    if (!data) {
      return NextResponse.json({
        mensaje: 'No tienes declaraciones pendientes.',
        declaracion: null
      })
    }

    return NextResponse.json({
      mensaje: 'Declaración encontrada.',
      declaracion: data
    })

  } catch (error) {
    console.error('ERROR GENERAL DECLARACIONES:', error)

    return NextResponse.json(
      { mensaje: 'Ocurrió un error al consultar las declaraciones.' },
      { status: 500 }
    )
  }
}
