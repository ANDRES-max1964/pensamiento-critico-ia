
'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'

type Props = {
  asignacionId?: number
}

type ResultadoEvaluacion = {
  puntaje: number
  retroalimentacion: string
}

export default function FormularioRespuesta({ asignacionId }: Props) {
  const router = useRouter()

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
        retroalimentacion: resultado.retroalimentacion
      })

    } catch {
      setMensaje('No fue posible enviar tu respuesta. Intenta nuevamente.')
    } finally {
      setEnviando(false)
    }
  }

  if (evaluacion) {
    return (
      <div className="mt-8 rounded-2xl border border-blue-200 bg-blue-50 p-6 text-center">

        <h2 className="text-2xl font-bold text-slate-800">
          ¡Desafío completado!
        </h2>

        <div className="mt-6 rounded-xl bg-white p-6 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Tu puntaje
          </p>

          <p className="mt-2 text-5xl font-bold text-blue-600">
            {evaluacion.puntaje}
            <span className="text-2xl text-slate-400"> / 10</span>
          </p>
        </div>

        <div className="mt-6 rounded-xl bg-white p-6 text-left shadow-sm">
          <h3 className="text-lg font-bold text-slate-800">
            Retroalimentación de tu respuesta
          </h3>

          <p className="mt-3 leading-relaxed text-slate-700">
            {evaluacion.retroalimentacion}
          </p>
        </div>

        <button
          type="button"
          onClick={() => router.refresh()}
          className="mt-6 w-full rounded-xl bg-blue-600 p-4 font-bold text-white hover:bg-blue-700"
        >
          Continuar
        </button>

      </div>
    )
  }

  return (
    <div className="mt-8">
      <p className="mb-4 text-center font-semibold text-slate-700">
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
    </div>
  )
}
