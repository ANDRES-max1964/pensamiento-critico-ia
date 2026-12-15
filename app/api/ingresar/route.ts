
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { crearSesion } from '@/lib/session'

export async function POST(request: Request) {
  export async function POST(request: Request) {
  try {
    const { codigo } = await request.json()

    if (!codigo || typeof codigo !== 'string') {
      return NextResponse.json({
        mensaje: 'Escribe un código de acceso válido.'
      }, { status: 400 })
    }

    // Validar estudiante e identificar su institución y unidad académica.
    const { data, error } = await supabase.rpc(
      'validar_codigo_estudiante_v2',
      { p_codigo: codigo.trim() }
    )

    if (error) {
      console.error('ERROR VALIDANDO ESTUDIANTE:', error)

      return NextResponse.json({
        mensaje: 'No fue posible validar el código.'
      }, { status: 500 })
    }

    if (!data || data.length === 0) {
      return NextResponse.json({
        mensaje: 'Código incorrecto o estudiante inactivo.'
      }, { status: 401 })
    }

    const estudiante = data[0]

    if (!estudiante.institucion_id || !estudiante.unidad_academica_id) {
      return NextResponse.json({
        mensaje: 'El estudiante no tiene una institución o unidad académica asignada.'
      }, { status: 400 })
    }

    // Las asignaciones institucionales son distribuidas automáticamente
    // por Supabase mediante sus funciones y disparadores.

    // Crear la sesión del estudiante.
    await crearSesion({
      id: estudiante.id,
      nombre: estudiante.nombre
    })

    return NextResponse.json({
      mensaje: `¡Bienvenido, ${estudiante.nombre}!`,
      acceso: true
    })

  } catch (error) {
    console.error('ERROR GENERAL DE INGRESO:', error)

    return NextResponse.json({
      mensaje: 'Ocurrió un error al procesar la solicitud.'
    }, { status: 500 })
  }
}
