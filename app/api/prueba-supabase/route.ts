import { NextResponse } from 'next/server'
import { supabase } from '@/lib/supabase'

export async function GET() {
  const { data, error } = await supabase
    .from('Estudiantes')
    .select('id')
    .limit(1)

  if (error) {
    return NextResponse.json({
      conexion: 'Error',
      detalle: error.message
    }, { status: 500 })
  }

  return NextResponse.json({
    conexion: 'Correcta',
    mensaje: 'La aplicación se comunicó con Supabase.'
  })
}