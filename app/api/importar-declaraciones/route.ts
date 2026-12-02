
import { NextResponse } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'

export async function POST(request: Request) {
  try {
    // Verificar la clave de conexión de Make
    const apiKey = request.headers.get('x-api-key')

    if (!apiKey || apiKey !== process.env.MAKE_API_KEY) {
      return NextResponse.json(
        { mensaje: 'No autorizado.' },
        { status: 401 }
      )
    }

    const body = await request.json()

    if (!Array.isArray(body.declaraciones) || body.declaraciones.length === 0) {
      return NextResponse.json(
        { mensaje: 'No se recibieron declaraciones.' },
        { status: 400 }
      )
    }

    // Preparar las declaraciones para Supabase
    const declaraciones = body.declaraciones.map((item: any) => ({
      codigo: item.codigo,
      tema: item.tema,
      declaracion: item.declaracion,
      veredicto: item.veredicto,
      dificultad: item.dificultad,
      nivel_dificultad: item.nivel_dificultad,
      justificacion_interna: item.justificacion_interna,
      fuentes: item.fuentes,
      criterio_evaluacion: item.criterio_evaluacion,
      fecha_generacion: item.fecha_generacion
    }))

    // Insertar sin duplicar códigos existentes
    const { data, error } = await supabaseAdmin
      .from('Declaraciones')
      .upsert(declaraciones, {
        onConflict: 'codigo',
        ignoreDuplicates: true
      })
      .select('codigo')

    if (error) {
      console.error('ERROR IMPORTANDO DECLARACIONES:', error)

      return NextResponse.json(
        {
          mensaje: 'No fue posible importar las declaraciones.',
          detalle: error.message
        },
        { status: 500 }
      )
    }

    return NextResponse.json({
      mensaje: 'Proceso de importación terminado.',
      recibidas: declaraciones.length,
      nuevas: data?.length ?? 0,
      duplicadas: declaraciones.length - (data?.length ?? 0)
    })

  } catch (error) {
    console.error('ERROR GENERAL DE IMPORTACIÓN:', error)

    return NextResponse.json(
      { mensaje: 'Ocurrió un error al importar las declaraciones.' },
      { status: 500 }
    )
  }
}
