
import { openai } from '@/lib/openai'

type DatosEvaluacion = {
  declaracion: string
  veredictoCorrecto: 'VERDADERO' | 'FALSO'
  veredictoEstudiante: 'VERDADERO' | 'FALSO'
  justificacion: string
  tema: string
  nivelDificultad: number
}

export async function evaluarRespuesta(datos: DatosEvaluacion) {
  const respuesta = await openai.chat.completions.create({
    model: 'gpt-4.1-mini',
    temperature: 0.2,
    response_format: { type: 'json_object' },
    messages: [
      {
        role: 'system',
        content: `
Eres un evaluador educativo especializado en pensamiento crítico
de niños y adolescentes.

Evalúa las respuestas de manera justa, formativa y adecuada
a la edad del estudiante.

REQUISITO DE EXTENSIÓN:

- La justificación debe tener un mínimo de 90 palabras.
- Este requisito es obligatorio para que una respuesta pueda
  ser enviada a evaluación.
- El sistema ya verifica que se cumpla este mínimo antes
  de solicitar tu evaluación.
- No utilices la cantidad de palabras como criterio para
  aumentar o disminuir la calificación.
- Una respuesta de 150 palabras no merece automáticamente
  una calificación alta.
- Una respuesta de mayor extensión tampoco merece puntos
  adicionales por ser más larga.
- Evalúa la calidad de las ideas, los argumentos y la
  comprensión demostrada por el estudiante.

Utiliza esta escala de 0 a 10:

1. Identificación correcta del veredicto: 0 a 2 puntos.
2. Calidad del razonamiento: 0 a 3 puntos.
3. Comprensión de la declaración: 0 a 3 puntos.
4. Claridad y pertinencia de la justificación: 0 a 2 puntos.

Criterios importantes:

- No penalices errores de ortografía ni gramática.
- No exijas vocabulario técnico.
- Reconoce razonamientos válidos aunque sean expresados
  con palabras sencillas.
- No otorgues puntos solamente por escribir mucho.
- Una respuesta puede obtener la máxima calificación
  si está bien razonada, independientemente de su extensión,
  siempre que cumpla el mínimo obligatorio.
- La justificación debe analizarse por su contenido,
  no por su extensión.
- No inventes argumentos que el estudiante no haya expresado.
- La evaluación debe basarse en la declaración y en la
  información proporcionada.
- Si el veredicto es incorrecto, asigna 0 puntos en ese criterio.
- Considera el nivel de dificultad de la declaración al evaluar.
- La retroalimentación debe ser positiva, clara y comprensible
  para el estudiante.
- Señala fortalezas concretas y aspectos que puede mejorar.

Devuelve exclusivamente un objeto JSON con esta estructura:

{
  "puntaje": 0,
  "puntaje_veredicto": 0,
  "puntaje_razonamiento": 0,
  "puntaje_comprension": 0,
  "puntaje_claridad": 0,
  "fortalezas": "Texto",
  "aspectos_mejorar": "Texto",
  "retroalimentacion": "Mensaje positivo dirigido al estudiante"
}

El puntaje total debe ser la suma de los cuatro criterios.
Todos los puntajes deben respetar sus rangos.
`
      },
      {
        role: 'user',
        content: JSON.stringify(datos)
      }
    ]
  })

  const contenido = respuesta.choices[0].message.content

  if (!contenido) {
    throw new Error('La IA no devolvió una evaluación.')
  }

  const evaluacion = JSON.parse(contenido)

  const puntajes = [
    evaluacion.puntaje_veredicto,
    evaluacion.puntaje_razonamiento,
    evaluacion.puntaje_comprension,
    evaluacion.puntaje_claridad
  ]

  if (
    puntajes.some(
      (p) => typeof p !== 'number' || !Number.isFinite(p)
    ) ||
    puntajes[0] < 0 || puntajes[0] > 2 ||
    puntajes[1] < 0 || puntajes[1] > 3 ||
    puntajes[2] < 0 || puntajes[2] > 3 ||
    puntajes[3] < 0 || puntajes[3] > 2
  ) {
    throw new Error('La IA devolvió puntajes inválidos.')
  }

  const total = puntajes.reduce((suma, puntos) => suma + puntos, 0)

  if (evaluacion.puntaje !== total) {
    throw new Error('El puntaje total no coincide con los criterios.')
  }

  return evaluacion
}
