
import Image from 'next/image'
import { obtenerSesion } from '@/lib/session'
import { redirect } from 'next/navigation'
import { connection } from 'next/server'
import { supabaseAdmin } from '@/lib/supabase-admin'
import FormularioRespuesta from './formulario-respuesta'

export const instant = false

export default async function Inicio() {
  await connection()

  const estudiante = await obtenerSesion()

  if (!estudiante) {
    redirect('/')
  }

  const { data, error } = await supabaseAdmin
    .from('Asignaciones')
    .select(`
      id,
      orden,
      estado,
      Declaraciones (
        id,
        tema,
        declaracion,
        nivel_dificultad
      )
    `)
    .eq('estudiante_id', estudiante.id)
    .eq('estado', 'pendiente')
    .order('orden', { ascending: true })
    .limit(1)
    .maybeSingle()

  const { count: totalDesafiosAsignados, error: errorConteo } =
    await supabaseAdmin
      .from('Asignaciones')
      .select('id', { count: 'exact', head: true })
      .eq('estudiante_id', estudiante.id)

  const totalDesafios = totalDesafiosAsignados || 0

  const relacion = data?.Declaraciones as
    | {
        id: number
        tema: string
        declaracion: string
        nivel_dificultad: number
      }
    | {
        id: number
        tema: string
        declaracion: string
        nivel_dificultad: number
      }[]
    | null

  const declaracion = Array.isArray(relacion)
    ? relacion[0]
    : relacion

  let resumen = null
  let errorResumen = false

  if (errorConteo) {
    console.error('ERROR AL CONTAR DESAFÍOS:', errorConteo)
    errorResumen = true
  }

  if (!data && !error) {
    const { data: asignaciones, error: errorAsignaciones } =
      await supabaseAdmin
        .from('Asignaciones')
        .select('id, estado')
        .eq('estudiante_id', estudiante.id)

    if (errorAsignaciones) {
      console.error('ERROR AL CONSULTAR ASIGNACIONES:', errorAsignaciones)
      errorResumen = true
    } else {
      const idsAsignaciones = (asignaciones || []).map(
        asignacion => asignacion.id
      )

      const { data: respuestas, error: errorRespuestas } =
        idsAsignaciones.length > 0
          ? await supabaseAdmin
              .from('Respuestas')
              .select('asignacion_id, puntaje')
              .in('asignacion_id', idsAsignaciones)
          : { data: [], error: null }

      if (errorRespuestas) {
        console.error('ERROR AL CONSULTAR RESPUESTAS:', errorRespuestas)
        errorResumen = true
      } else {
        const totalDesafios = (asignaciones || []).length

        const desafiosCompletados = (asignaciones || []).filter(
          asignacion => asignacion.estado === 'completada'
        ).length

        const puntajeTotal = (respuestas || []).reduce(
          (suma, respuesta) =>
            suma + Number(respuesta.puntaje || 0),
          0
        )

        const cantidadRespuestas = (respuestas || []).length

        const promedio = cantidadRespuestas > 0
          ? puntajeTotal / cantidadRespuestas
          : 0

        resumen = {
          totalDesafios,
          desafiosCompletados,
          puntajeTotal,
          puntajeMaximo: totalDesafios * 10,
          promedio,
          terminado:
            totalDesafios > 0 &&
            desafiosCompletados === totalDesafios
        }
      }
    }
  }

  console.log('ESTUDIANTE:', estudiante.id)
  console.log('RESUMEN CALCULADO:', resumen)
  console.log('ERROR RESUMEN:', errorResumen)

  return (
    <main className="min-h-screen bg-slate-100 px-4 py-8 md:px-6 md:py-12">
      <div className="mx-auto max-w-6xl">

        <header className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-slate-800">
            Pensamiento Crítico IA
          </h1>

          <p className="mt-2 text-slate-600">
            ¡Hola, {estudiante.nombre}!
          </p>
        </header>

        <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-[minmax(0,3fr)_minmax(220px,1fr)]">

          <section className="min-w-0 rounded-2xl bg-white p-5 shadow-lg md:p-8">

            {error ? (
              <p className="text-center text-red-600">
                No pudimos cargar tu declaración. Intenta nuevamente.
              </p>
            ) : data && declaracion ? (
              <FormularioRespuesta
                asignacionId={data.id}
                orden={data.orden}
                nivelDificultad={declaracion.nivel_dificultad}
                totalDesafios={totalDesafios}
                tema={declaracion.tema}
                declaracion={declaracion.declaracion}
              />
            ) : errorResumen ? (
              <p className="py-8 text-center text-red-600">
                No fue posible consultar tus resultados. Intenta nuevamente.
              </p>
            ) : resumen?.terminado ? (
              <div className="py-6 text-center">

                <h2 className="text-3xl font-bold text-slate-800">
                  ¡Felicitaciones, {estudiante.nombre}!
                </h2>

                <p className="mt-3 text-lg text-slate-600">
                  ¡Has completado todos tus desafíos!
                </p>

                <div className="mt-8 grid grid-cols-2 gap-4">

                  <div className="rounded-xl bg-blue-50 p-5">
                    <p className="text-sm font-semibold text-slate-500">
                      Desafíos completados
                    </p>

                    <p className="mt-2 text-3xl font-bold text-blue-700">
                      {resumen.desafiosCompletados}/{resumen.totalDesafios}
                    </p>
                  </div>

                  <div className="rounded-xl bg-blue-50 p-5">
                    <p className="text-sm font-semibold text-slate-500">
                      Puntaje acumulado
                    </p>

                    <p className="mt-2 text-3xl font-bold text-blue-700">
                      {resumen.puntajeTotal}/{resumen.puntajeMaximo}
                    </p>
                  </div>

                </div>

                <div className="mt-4 rounded-xl bg-slate-50 p-6">
                  <p className="text-sm font-semibold text-slate-500">
                    Promedio de tus evaluaciones
                  </p>

                  <p className="mt-2 text-4xl font-bold text-slate-800">
                    {resumen.promedio.toFixed(1)}
                    <span className="text-xl text-slate-400"> / 10</span>
                  </p>
                </div>

                <p className="mt-8 leading-relaxed text-slate-600">
                  Has demostrado curiosidad, capacidad de análisis y ganas de aprender.
                  ¡Sigue cuestionando, investigando y formando tus propias opiniones!
                </p>

              </div>
            ) : (
              <div className="py-8 text-center">
                <h2 className="text-2xl font-bold text-slate-800">
                  No tienes desafíos pendientes
                </h2>

                <p className="mt-3 text-slate-600">
                  Pronto tendrás nuevas declaraciones para resolver.
                </p>
              </div>
            )}

            <form
              action="/api/cerrar-sesion"
              method="POST"
              className="mt-8 text-center"
            >
              <button
                type="submit"
                className="rounded-lg bg-slate-200 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-300"
              >
                Cerrar sesión
              </button>
            </form>

          </section>

          <aside className="relative h-[320px] w-full overflow-hidden rounded-2xl bg-slate-900 shadow-lg md:h-auto md:min-h-[420px]">
            <Image
              src="/imagenes/pensamiento-critico-nueva2.png"
              alt="Ilustración sobre pensamiento crítico, ideas y conocimiento"
              fill
              priority
              sizes="(max-width: 768px) 100vw, 25vw"
              className="object-cover object-center"
            />
          </aside>

        </div>
      </div>
    </main>
  )
}
