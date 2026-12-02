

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

  const relacion = data?.Declaraciones as unknown as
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

  return (
    <main className="min-h-screen bg-slate-100 px-6 py-12">
      <div className="mx-auto max-w-2xl">

        <header className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-slate-800">
            Pensamiento Crítico IA
          </h1>

          <p className="mt-2 text-slate-600">
            ¡Hola, {estudiante.nombre}!
          </p>
        </header>

        <section className="rounded-2xl bg-white p-8 shadow-lg">

          {error ? (
            <p className="text-center text-red-600">
              No pudimos cargar tu declaración. Intenta nuevamente.
            </p>
          ) : !data || !declaracion ? (
            <div className="py-8 text-center">
              <h2 className="text-2xl font-bold text-slate-800">
                ¡Has completado tus desafíos!
              </h2>
              <p className="mt-3 text-slate-600">
                Pronto tendrás nuevas declaraciones para resolver.
              </p>
            </div>
          ) : (
            <>
              <div className="mb-6 flex items-center justify-between">
                <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
                  Desafío {data.orden}
                </span>

                <span className="text-sm text-slate-500">
                  Nivel {declaracion.nivel_dificultad}
                </span>
              </div>

              <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-blue-600">
                Tema: {declaracion.tema}
              </p>

              <h2 className="text-xl font-semibold text-slate-700">
                Lee atentamente esta declaración:
              </h2>

              <div className="mt-5 rounded-xl bg-blue-50 p-6">
                <p className="text-xl leading-relaxed text-slate-800">
                  {declaracion.declaracion}
                </p>
              </div>

              <p className="mt-6 text-center text-slate-600">
                ¿Qué piensas? ¿Crees que esta afirmación es verdadera o falsa?
              </p>

              <FormularioRespuesta asignacionId={data.id} />
            </>
          )}

          <form action="/api/cerrar-sesion" method="POST" className="mt-8 text-center">
            <button
              type="submit"
              className="rounded-lg bg-slate-200 px-5 py-3 font-semibold text-slate-700 hover:bg-slate-300"
            >
              Cerrar sesión
            </button>
          </form>

        </section>
      </div>
    </main>
  )
}
