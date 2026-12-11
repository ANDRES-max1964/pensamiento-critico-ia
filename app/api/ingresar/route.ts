
import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'
import { supabaseAdmin } from '@/lib/supabase-admin'
import { crearSesion } from '@/lib/session'

// Máximo de desafíos pendientes simultáneamente.
const LIMITE_DESAFIOS = 3
console.log('VERSION DE INGRESO CON HERENCIA INSTITUCIONAL')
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

    // Consultar las unidades académicas activas de la institución.
    const { data: unidades, error: errorUnidades } =
      await supabaseAdmin
        .from('Unidades_Academicas')
        .select('id, parent_id, institucion_id')
        .eq('institucion_id', estudiante.institucion_id)
        .eq('estado', true)

    if (errorUnidades) {
      console.error('ERROR CONSULTANDO UNIDADES:', errorUnidades)

      return NextResponse.json({
        mensaje: 'No fue posible consultar las unidades académicas.'
      }, { status: 500 })
    }

    // Construir la lista de la unidad del estudiante y sus unidades superiores.
    const unidadesPorId = new Map(
      (unidades || []).map(unidad => [Number(unidad.id), unidad])
    )

    const unidadesAplicables: number[] = []
    const unidadesVisitadas = new Set<number>()

    let unidadActualId: number | null =
      Number(estudiante.unidad_academica_id)

    while (unidadActualId !== null) {
      if (unidadesVisitadas.has(unidadActualId)) {
        break
      }

      unidadesVisitadas.add(unidadActualId)

      const unidad = unidadesPorId.get(unidadActualId)

      if (!unidad) {
        break
      }

      unidadesAplicables.push(Number(unidad.id))

      unidadActualId = unidad.parent_id
        ? Number(unidad.parent_id)
        : null
    }

    if (unidadesAplicables.length === 0) {
      return NextResponse.json({
        mensaje: 'No se encontró la unidad académica del estudiante.'
      }, { status: 400 })
    }

    // Consultar las asignaciones institucionales activas.
    const { data: asignacionesInstitucionales, error: errorInstitucionales } =
      await supabaseAdmin
        .from('Asignaciones_Unidades')
        .select('id, declaracion_id, orden')
        .in('unidad_academica_id', unidadesAplicables)
        .eq('estado', 'activa')
        .order('orden', { ascending: true })

    if (errorInstitucionales) {
      console.error('ERROR CONSULTANDO ASIGNACIONES INSTITUCIONALES:', errorInstitucionales)

      return NextResponse.json({
        mensaje: 'No fue posible consultar las asignaciones institucionales.'
      }, { status: 500 })
    }

    // Consultar todas las asignaciones existentes del estudiante.
    const { data: asignacionesExistentes, error: errorExistentes } =
      await supabaseAdmin
        .from('Asignaciones')
        .select('id, declaracion_id, asignacion_unidad_id, orden, estado')
        .eq('estudiante_id', estudiante.id)

    if (errorExistentes) {
      console.error('ERROR CONSULTANDO ASIGNACIONES:', errorExistentes)

      return NextResponse.json({
        mensaje: 'No fue posible consultar las asignaciones del estudiante.'
      }, { status: 500 })
    }

    const existentes = asignacionesExistentes || []

    // Identificar los orígenes y declaraciones que el estudiante ya tiene.
    const origenesExistentes = new Set(
      existentes
        .map(asignacion => asignacion.asignacion_unidad_id)
        .filter(id => id !== null)
        .map(Number)
    )

    const declaracionesExistentes = new Set(
      existentes.map(asignacion => Number(asignacion.declaracion_id))
    )

    // Calcular el último número de orden utilizado.
    const maxOrden = existentes.reduce(
      (maximo, asignacion) =>
        Math.max(maximo, Number(asignacion.orden) || 0),
      0
    )

    // Identificar nuevas asignaciones institucionales sin duplicar declaraciones.
    const nuevasAsignaciones: {
      estudiante_id: number
      declaracion_id: number
      asignacion_unidad_id: number
      orden: number
      estado: string
    }[] = []

    let siguienteOrden = maxOrden + 1

    for (const asignacion of asignacionesInstitucionales || []) {
      const origenId = Number(asignacion.id)
      const declaracionId = Number(asignacion.declaracion_id)

      if (
        origenesExistentes.has(origenId) ||
        declaracionesExistentes.has(declaracionId)
      ) {
        continue
      }

      nuevasAsignaciones.push({
        estudiante_id: estudiante.id,
        declaracion_id: declaracionId,
        asignacion_unidad_id: origenId,
        orden: siguienteOrden,
        estado: 'en espera'
      })

      origenesExistentes.add(origenId)
      declaracionesExistentes.add(declaracionId)
      siguienteOrden++
    }

    // Guardar todas las nuevas asignaciones institucionales.
    if (nuevasAsignaciones.length > 0) {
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

    // Consultar nuevamente todas las asignaciones del estudiante.
    const { data: todasLasAsignaciones, error: errorTodas } =
      await supabaseAdmin
        .from('Asignaciones')
        .select('id, orden, estado')
        .eq('estudiante_id', estudiante.id)
        .in('estado', ['pendiente', 'en espera'])
        .order('orden', { ascending: true, nullsFirst: false })
        .order('id', { ascending: true })

    if (errorTodas) {
      console.error('ERROR CONSULTANDO ESTADOS:', errorTodas)

      return NextResponse.json({
        mensaje: 'No fue posible organizar los desafíos disponibles.'
      }, { status: 500 })
    }

    // Mantener máximo tres desafíos pendientes.
    const asignacionesOrdenadas = todasLasAsignaciones || []

    const idsPendientes = asignacionesOrdenadas
      .slice(0, LIMITE_DESAFIOS)
      .map(asignacion => asignacion.id)

    const idsEnEspera = asignacionesOrdenadas
      .slice(LIMITE_DESAFIOS)
      .map(asignacion => asignacion.id)

    // Activar los primeros tres desafíos.
    if (idsPendientes.length > 0) {
      const { error: errorPendientes } = await supabaseAdmin
        .from('Asignaciones')
        .update({ estado: 'pendiente' })
        .in('id', idsPendientes)
        .eq('estudiante_id', estudiante.id)

      if (errorPendientes) {
        console.error('ERROR ACTIVANDO DESAFÍOS:', errorPendientes)

        return NextResponse.json({
          mensaje: 'No fue posible activar los desafíos.'
        }, { status: 500 })
      }
    }

    // Dejar los demás desafíos en espera.
    if (idsEnEspera.length > 0) {
      const { error: errorEspera } = await supabaseAdmin
        .from('Asignaciones')
        .update({ estado: 'en espera' })
        .in('id', idsEnEspera)
        .eq('estudiante_id', estudiante.id)

      if (errorEspera) {
        console.error('ERROR ORGANIZANDO DESAFÍOS EN ESPERA:', errorEspera)

        return NextResponse.json({
          mensaje: 'No fue posible organizar los desafíos pendientes.'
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
