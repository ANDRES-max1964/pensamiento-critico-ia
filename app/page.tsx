

'use client'

import { useState } from 'react'

export default function Home() {
  const [codigo, setCodigo] = useState('')
  const [mensaje, setMensaje] = useState('')
  const [cargando, setCargando] = useState(false)

  async function ingresar() {
    if (!codigo.trim()) {
      setMensaje('Escribe tu código de acceso.')
      return
    }

    setCargando(true)
    setMensaje('')

    try {
      const respuesta = await fetch('/api/ingresar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ codigo: codigo.trim() })
      })

      const resultado = await respuesta.json()
      if (resultado.acceso) {
  window.location.href = '/inicio'
  return
}

setMensaje(resultado.mensaje)
    } catch {
      setMensaje('No fue posible conectar con el servidor.')
    } finally {
      setCargando(false)
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 px-6 py-12">
      <section className="w-full max-w-md rounded-2xl bg-white p-8 shadow-lg">
        <div className="mb-8 text-center">
          <div className="mb-4 text-5xl">🧠</div>
          <h1 className="text-3xl font-bold text-slate-800">
            Pensamiento Crítico IA
          </h1>
          <p className="mt-3 text-slate-500">
            Aprende a analizar, cuestionar y formar tus propias opiniones.
          </p>
        </div>

        <div className="space-y-5">
          <div>
            <label htmlFor="codigo" className="mb-2 block text-sm font-semibold text-slate-700">
              Código de acceso
            </label>
            <input
              id="codigo"
              type="text"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value)}
              placeholder="Escribe tu código"
              className="w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-800 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
            />
          </div>

          <button
            type="button"
            onClick={ingresar}
            disabled={cargando}
            className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {cargando ? 'Verificando...' : 'Ingresar'}
          </button>

          {mensaje && (
            <p className="text-center text-sm text-slate-600">
              {mensaje}
            </p>
          )}
        </div>

        <p className="mt-8 text-center text-xs text-slate-400">
          Un espacio para pensar, aprender y descubrir.
        </p>
      </section>
    </main>
  )
}

