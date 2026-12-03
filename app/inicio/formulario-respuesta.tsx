
'use client'

import { useState } from 'react'

type Props = {
  asignacionId?: number
  orden: number
  nivelDificultad: number
  totalDesafios: number
  tema: string
  declaracion: string
}

type ResultadoEvaluacion = {
  puntaje: number
  puntaje_veredicto: number
  puntaje_razonamiento: number
  puntaje_comprension: number
  puntaje_claridad: number
  retroalimentacion: string
}

export default function FormularioRespuesta({
  asignacionId,
  orden,
  nivelDificultad,
  totalDesafios,
  tema,
  declaracion
}: Props) {
  const [veredicto, setVeredicto] = useState('')
  const [justificacion, setJustificacion] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [evaluacion, setEvaluacion] = useState<ResultadoEvaluacion | null>(null)

  async function enviarRespuesta() {
    if (!asignacionId || !veredicto || !justificacion.trim()) {
      setMensaje('Selecciona una respuesta y escribe tu justificación.')
      return
    }

    setEnviando(true)
    setMensaje('')

    try {
      const respuesta = await fetch('/api/respuestas', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          asignacion_id: asignacionId,
          veredicto,
          justificacion
        })
      })

      const resultado = await respuesta.json()

      if (!respuesta.ok) {
        setMensaje(resultado.mensaje || 'No fue posible enviar tu respuesta.')
        return
      }

      setEvaluacion({
        puntaje: resultado.puntaje,
        puntaje_veredicto: resultado.puntaje_veredicto,
        puntaje_razonamiento: resultado.puntaje_razonamiento,
        puntaje_comprension: resultado.puntaje_comprension,
        puntaje_claridad: resultado.puntaje_claridad,
        retroalimentacion: resultado.retroalimentacion
      })

    } catch {
      setMensaje('No fue posible enviar tu respuesta. Intenta nuevamente.')
    } finally {
      setEnviando(false)
    }
  }

  return (
    <div className="mt-8">

      <div className="mb-6 flex items-center justify-between">
        <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
          Desafío {orden}/{totalDesafios}
        </span>

        <span className="rounded-full bg-blue-100 px-4 py-2 text-sm font-semibold text-blue-700">
          Nivel {nivelDificultad}
        </span>
      </div>

      {evaluacion ? (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-6">

          <h2 className="text-2xl font-bold text-slate-800 text-center">
            Tu respuesta
          </h2>

          <div className="mt-5 rounded-xl border border-violet-200 bg-violet-50 p-6">
            <p className="text-xl leading-relaxed text-slate-800">
              {declaracion}
            </p>
          </div>

          <div className="mt-6 rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Elegiste
            </p>

            <p className={`mt-2 text-xl font-bold ${
              veredicto === 'VERDADERO'
                ? 'text-green-700'
                : 'text-red-700'
            }`}>
              {veredicto}
            </p>
          </div>

          <div className="mt-4 rounded-xl bg-white p-5 shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Tu justificación
            </p>

            <p className="mt-3 leading-relaxed text-slate-700 whitespace-pre-wrap">
              {justificacion}
            </p>
          </div>

          <h2 className="mt-8 text-2xl font-bold text-slate-800 text-center">
            Evaluación de tu respuesta
          </h2>

          <div className="mt-5 rounded-xl bg-white p-6 text-center shadow-sm">
            <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
              Puntaje obtenido
            </p>

            <p className="mt-2 text-5xl font-bold text-blue-600">
              {evaluacion.puntaje}
              <span className="text-2xl text-slate-400"> / 10</span>
            </p>
          </div>

          <div className="mt-4 rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-800">
              Desglose de la evaluación
            </h3>

            <div className="mt-4 space-y-4">

              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-slate-700">
                  Veredicto
                </span>
                <span className="font-bold text-slate-800">
                  {evaluacion.puntaje_veredicto} / 2
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-slate-700">
                  Razonamiento
                </span>
                <span className="font-bold text-slate-800">
                  {evaluacion.puntaje_razonamiento} / 3
                </span>
              </div>

              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <span className="text-slate-700">
                  Comprensión
                </span>
                <span className="font-bold text-slate-800">
                  {evaluacion.puntaje_comprension} / 3
                </span>
              </div>

              <div className="flex items-center justify-between">
                <span className="text-slate-700">
                  Claridad
                </span>
                <span className="font-bold text-slate-800">
                  {evaluacion.puntaje_claridad} / 2
                </span>
              </div>

            </div>
          </div>

          <div className="mt-4 rounded-xl bg-white p-6 shadow-sm">
            <h3 className="text-lg font-bold text-slate-800">
              Análisis de tu respuesta
            </h3>

            <p className="mt-3 leading-relaxed text-slate-700">
              {evaluacion.retroalimentacion}
            </p>
          </div>

          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 w-full rounded-xl bg-blue-600 p-4 font-bold text-white hover:bg-blue-700"
          >
            Continuar
          </button>

        </div>
      ) : (
        <>
          <p className="mb-3 text-sm font-semibold uppercase tracking-wider text-blue-600">
            {tema}
          </p>

          <h2 className="text-xl font-semibold text-slate-700">
            Lee atentamente esta declaración:
          </h2>

          <div className="mt-5 rounded-xl border border-violet-200 bg-violet-50 p-6">
            <p className="text-xl leading-relaxed text-slate-800">
              {declaracion}
            </p>
          </div>

          <p className="mb-4 mt-8 text-center font-semibold text-slate-700">
            Selecciona tu respuesta:
          </p>

          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => setVeredicto('VERDADERO')}
              className={`rounded-xl border-2 p-4 font-bold transition ${
                veredicto === 'VERDADERO'
                  ? 'border-green-600 bg-green-100 text-green-800'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              VERDADERO
            </button>

            <button
              type="button"
              onClick={() => setVeredicto('FALSO')}
              className={`rounded-xl border-2 p-4 font-bold transition ${
                veredicto === 'FALSO'
                  ? 'border-red-600 bg-red-100 text-red-800'
                  : 'border-slate-200 bg-white text-slate-600'
              }`}
            >
              FALSO
            </button>
          </div>

          <div className="mt-8">
            <label className="mb-3 block font-semibold text-slate-700">
              Explica por qué elegiste esa respuesta:
            </label>

            <textarea
              value={justificacion}
              onChange={(e) => setJustificacion(e.target.value)}
              placeholder="Escribe aquí tu explicación..."
              rows={5}
              className="w-full rounded-xl border border-slate-300 p-4 text-slate-700 outline-none focus:border-blue-500"
            />
          </div>

          <button
            type="button"
            onClick={enviarRespuesta}
            disabled={enviando || !asignacionId}
            className="mt-6 w-full rounded-xl bg-blue-600 p-4 font-bold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            {enviando ? 'Evaluando tu respuesta...' : 'Enviar respuesta'}
          </button>

          {mensaje && (
            <p className="mt-4 text-center text-sm text-slate-600">
              {mensaje}
            </p>
          )}
        </>
      )}

    </div>
  )
}
