
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { crearSesion } from '@/lib/session'

// Cantidad de declaraciones que recibirá cada estudiante
const CANTIDAD_DECLARACIONES = 20

export async function POST(request: Request) {
  try {
    const { codigo } = await request.json()

    if (!codigo || typeof codigo !== 'string') {
      return NextResponse.json({
        mensaje: 'Escribe un código de acceso válido.'
      }, { status: 400 })
    }

    const { data, error } = await supabase.rpc(
      'validar_codigo_estudiante',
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

    // Comprobar si el estudiante ya tiene asignaciones
    const { data: asignaciones, error: errorAsignaciones } =
      await supabaseAdmin
        .from('Asignaciones')
        .select('id')
        .eq('estudiante_id', estudiante.id)
        .limit(1)

    if (errorAsignaciones) {
      console.error('ERROR CONSULTANDO ASIGNACIONES:', errorAsignaciones)

      return NextResponse.json({
        mensaje: 'No fue posible consultar las asignaciones.'
      }, { status: 500 })
    }

    // Crear asignaciones solamente si todavía no tiene ninguna
    if (!asignaciones || asignaciones.length === 0) {

      // Consultar todas las declaraciones disponibles
      const { data: declaraciones, error: errorDeclaraciones } =
        await supabaseAdmin
          .from('Declaraciones')
          .select('id')

      if (errorDeclaraciones) {
        console.error('ERROR CONSULTANDO DECLARACIONES:', errorDeclaraciones)

        return NextResponse.json({
          mensaje: 'No fue posible consultar las declaraciones.'
        }, { status: 500 })
      }

      if (!declaraciones || declaraciones.length < CANTIDAD_DECLARACIONES) {
        return NextResponse.json({
          mensaje: `Se necesitan al menos ${CANTIDAD_DECLARACIONES} declaraciones para comenzar.`
        }, { status: 400 })
      }

      // Mezclar aleatoriamente las declaraciones
      const seleccionadas = [...declaraciones]
        .sort(() => Math.random() - 0.5)
        .slice(0, CANTIDAD_DECLARACIONES)

      // Preparar las asignaciones
      const nuevasAsignaciones = seleccionadas.map(
        (declaracion, indice) => ({
          estudiante_id: estudiante.id,
          declaracion_id: declaracion.id,
          orden: indice + 1,
          estado: 'pendiente'
        })
      )

      // Guardar las asignaciones
      const { error: errorInsertar } = await supabaseAdmin
        .from('Asignaciones')
        .insert(nuevasAsignaciones)

      if (errorInsertar) {
        console.error('ERROR CREANDO ASIGNACIONES:', errorInsertar)

        return NextResponse.json({
          mensaje: 'No fue posible crear las asignaciones.'
        }, { status: 500 })
      }
    }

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
