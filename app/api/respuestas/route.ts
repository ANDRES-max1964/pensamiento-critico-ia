
import { NextResponse } from 'next/server'
import { obtenerSesion } from '@/lib/session'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { evaluarRespuesta } from '@/lib/evaluar-respuesta'

// Máximo de desafíos pendientes simultáneamente.
const LIMITE_DESAFIOS = 3
console.log('VERSION DE RESPUESTAS CON DIAGNOSTICO')


export async function POST(request: Request) {
  try {
    const estudiante = await obtenerSesion()

    if (!estudiante) {
      return NextResponse.json(
        { mensaje: 'Debes iniciar sesión.' },
        { status: 401 }
      )
    }

    const { asignacion_id, veredicto, justificacion } =
      await request.json()

    if (
      !Number.isInteger(asignacion_id) ||
      !['VERDADERO', 'FALSO'].includes(veredicto) ||
      typeof justificacion !== 'string' ||
      !justificacion.trim()
    ) {
      return NextResponse.json(
        { mensaje: 'Debes seleccionar una respuesta y escribir tu justificación.' },
        { status: 400 }
      )
    }

    const numeroPalabras = justificacion.trim().split(/\s+/).length

    if (numeroPalabras < 90) {
      return NextResponse.json(
        {
          mensaje: `Tu explicación debe tener mínimo 90 palabras. Actualmente tiene ${numeroPalabras}.`
        },
        { status: 400 }
      )
    }

    const { data: asignacion, error: errorAsignacion } =
      await supabaseAdmin
        .from('Asignaciones')
        .select('id, declaracion_id')
        .eq('id', asignacion_id)
        .eq('estudiante_id', estudiante.id)
        .eq('estado', 'pendiente')
        .maybeSingle()

    if (errorAsignacion || !asignacion) {
      return NextResponse.json(
        { mensaje: 'La asignación no está disponible.' },
        { status: 404 }
      )
    }

    const { data: respuestaExistente } = await supabaseAdmin
      .from('Respuestas')
      .select('id')
      .eq('asignacion_id', asignacion_id)
      .maybeSingle()

    if (respuestaExistente) {
      return NextResponse.json(
        { mensaje: 'Esta declaración ya fue respondida.' },
        { status: 409 }
      )
    }

    const { data: declaracion, error: errorDeclaracion } =
      await supabaseAdmin
        .from('Declaraciones')
        .select('declaracion, veredicto, tema, nivel_dificultad')
        .eq('id', asignacion.declaracion_id)
        .single()

    if (errorDeclaracion || !declaracion) {
      console.error('ERROR AL CONSULTAR DECLARACIÓN:', errorDeclaracion)

      return NextResponse.json(
        { mensaje: 'No fue posible consultar la declaración para evaluarla.' },
        { status: 500 }
      )
    }

    const evaluacion = await evaluarRespuesta({
      declaracion: declaracion.declaracion,
      veredictoCorrecto: declaracion.veredicto,
      veredictoEstudiante: veredicto,
      justificacion: justificacion.trim(),
      tema: declaracion.tema,
      nivelDificultad: declaracion.nivel_dificultad
    })

    const { error: errorRespuesta } = await supabaseAdmin
      .from('Respuestas')
      .insert({
        asignacion_id,
        estudiante_id: estudiante.id,
        veredicto_estudiante: veredicto,
        justificacion: justificacion.trim(),
        fecha_respuesta: new Date().toISOString(),
        estado: 'enviada',
        puntaje: evaluacion.puntaje,
        retroalimentacion: evaluacion.retroalimentacion,
        evaluacion_ia: evaluacion,
        fecha_evaluacion: new Date().toISOString()
      })

    if (errorRespuesta) {
      console.error(
        `ERROR AL GUARDAR RESPUESTA: ${errorRespuesta.code} | ${errorRespuesta.message} | ${errorRespuesta.details} | ${errorRespuesta.hint}`
      )

      return NextResponse.json(
        { mensaje: 'No fue posible guardar tu respuesta y evaluación.' },
        { status: 500 }
      )
    }

    const { error: errorActualizacion } = await supabaseAdmin
      .from('Asignaciones')
      .update({ estado: 'completada' })
      .eq('id', asignacion_id)
      .eq('estudiante_id', estudiante.id)

    if (errorActualizacion) {
      console.error('ERROR AL ACTUALIZAR ASIGNACIÓN:', errorActualizacion)

      return NextResponse.json(
        { mensaje: 'La respuesta se guardó, pero no se pudo actualizar la asignación.' },
        { status: 500 }
      )
    }

    console.log('ASIGNACION COMPLETADA:', asignacion_id)

    // Consultar los desafíos que siguen pendientes.
    const { data: pendientes, error: errorPendientes } =
      await supabaseAdmin
        .from('Asignaciones')
        .select('id')
        .eq('estudiante_id', estudiante.id)
        .eq('estado', 'pendiente')

    if (errorPendientes) {
      console.error('ERROR AL CONSULTAR DESAFÍOS PENDIENTES:', errorPendientes)
    } else {
      const cuposDisponibles = Math.max(
        0,
        LIMITE_DESAFIOS - (pendientes || []).length
      )

      console.log('DIAGNOSTICO DE CUPOS:', {
  estudiante: estudiante.id,
  pendientes: (pendientes || []).length,
  limite: LIMITE_DESAFIOS,
  cuposDisponibles
})

      // Si hay cupos disponibles, buscar los siguientes desafíos en espera.
      if (cuposDisponibles > 0) {
        const { data: enEspera, error: errorEspera } =
          await supabaseAdmin
            .from('Asignaciones')
            .select('id')
            .eq('estudiante_id', estudiante.id)
            .eq('estado', 'en espera')
            .order('orden', { ascending: true, nullsFirst: false })
            .order('id', { ascending: true })
            .limit(cuposDisponibles)

        if (errorEspera) {
          console.error('ERROR AL CONSULTAR DESAFÍOS EN ESPERA:', errorEspera)
        } else if (enEspera && enEspera.length > 0) {
          const idsParaActivar = enEspera.map(a => a.id)

          console.log('DESAFIOS EN ESPERA ENCONTRADOS:', enEspera)
          
          const { error: errorActivacion } = await supabaseAdmin
            .from('Asignaciones')
            .update({ estado: 'pendiente' })
            .in('id', idsParaActivar)
            .eq('estudiante_id', estudiante.id)
            .eq('estado', 'en espera')

          if (errorActivacion) {
            console.error('ERROR AL ACTIVAR DESAFÍOS EN ESPERA:', errorActivacion)
          } else {
            console.log(
              'DESAFÍOS ACTIVADOS DESDE ESPERA:',
              idsParaActivar
            )
          }
        }
      }
    }

    return NextResponse.json({
      mensaje: 'Tu respuesta fue evaluada y guardada correctamente.',
      puntaje: evaluacion.puntaje,
      puntaje_veredicto: evaluacion.puntaje_veredicto,
      puntaje_razonamiento: evaluacion.puntaje_razonamiento,
      puntaje_comprension: evaluacion.puntaje_comprension,
      puntaje_claridad: evaluacion.puntaje_claridad,
      retroalimentacion: evaluacion.retroalimentacion
    })

  } catch (error) {
    console.error('ERROR GENERAL RESPUESTAS:', error)

    return NextResponse.json(
      { mensaje: 'Ocurrió un error al procesar y evaluar tu respuesta.' },
      { status: 500 }
    )
  }
}
