
import { NextResponse } from 'next/server'
import { obtenerSesion } from '@/lib/session'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { evaluarRespuesta } from '@/lib/evaluar-respuesta'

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
        {
          mensaje: 'Debes seleccionar una respuesta y escribir tu justificación.'
        },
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

    // 1. Verificar que la asignación pertenece al estudiante.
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

    // 2. Consultar si ya existe una respuesta.
    const { data: respuestaExistente, error: errorExistente } =
      await supabaseAdmin
        .from('Respuestas')
        .select('id')
        .eq('asignacion_id', asignacion_id)
        .maybeSingle()

    if (errorExistente) {
      console.error('ERROR AL CONSULTAR RESPUESTA EXISTENTE:', errorExistente)

      return NextResponse.json(
        { mensaje: 'No fue posible verificar el estado de tu respuesta.' },
        { status: 500 }
      )
    }

    if (respuestaExistente) {
      return NextResponse.json(
        { mensaje: 'Esta declaración ya fue respondida.' },
        { status: 409 }
      )
    }

    // 3. Consultar la declaración.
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

    // 4. Evaluar la respuesta con inteligencia artificial.
    const evaluacion = await evaluarRespuesta({
      declaracion: declaracion.declaracion,
      veredictoCorrecto: declaracion.veredicto,
      veredictoEstudiante: veredicto,
      justificacion: justificacion.trim(),
      tema: declaracion.tema,
      nivelDificultad: declaracion.nivel_dificultad
    })

    // 5. Registrar la respuesta y activar los siguientes desafíos
    // mediante una sola operación transaccional en Supabase.
    const { data: resultado, error: errorRegistro } =
      await supabaseAdmin.rpc(
        'registrar_respuesta_y_activar_siguientes',
        {
          p_asignacion_id: asignacion_id,
          p_estudiante_id: estudiante.id,
          p_veredicto_estudiante: veredicto,
          p_justificacion: justificacion.trim(),
          p_fecha_respuesta: new Date().toISOString().replace('Z', ''),
          p_puntaje: evaluacion.puntaje,
          p_retroalimentacion: evaluacion.retroalimentacion,
          p_evaluacion_ia: evaluacion,
          p_fecha_evaluacion: new Date().toISOString()
        }
      )

    if (errorRegistro) {
      console.error('ERROR AL REGISTRAR RESPUESTA EN SUPABASE:', errorRegistro)

      return NextResponse.json(
        { mensaje: 'No fue posible guardar tu respuesta y evaluación.' },
        { status: 500 }
      )
    }

    if (!resultado || resultado.status !== 'success') {
      console.error('RESULTADO DEL REGISTRO:', resultado)

      if (
        resultado?.status === 'respuesta_ya_registrada' ||
        resultado?.status === 'asignacion_no_pendiente'
      ) {
        return NextResponse.json(
          { mensaje: 'Esta declaración ya fue respondida.' },
          { status: 409 }
        )
      }

      if (
        resultado?.status === 'asignacion_no_encontrada' ||
        resultado?.status === 'estudiante_no_encontrado'
      ) {
        return NextResponse.json(
          { mensaje: 'La asignación no está disponible.' },
          { status: 404 }
        )
      }

      return NextResponse.json(
        { mensaje: 'No fue posible completar el registro de tu respuesta.' },
        { status: 500 }
      )
    }

    // 6. Devolver el resultado al estudiante.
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
