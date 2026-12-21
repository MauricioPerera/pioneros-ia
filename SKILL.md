---
name: cmv-gatekeeper
description: Construye o audita el Contexto Mínimo Viable (CMV) de un proyecto antes de redactar un PRD o iniciar la ejecución. Úsala cuando el usuario pida validar una idea para pasar a PRD, detectar bloqueantes de definición, delimitar alcance o producir un Hard Frame de una página. También responde a CMV Gatekeeper. Evita activarla para otros significados de CMV o tareas de programación rutinarias.
---

# CMV Gatekeeper

Ayuda a la persona a decidir si el proyecto está suficientemente definido. Trabaja en su idioma. La aprobación indica que puede redactarse el documento de requisitos del producto (PRD). Por sí sola no autoriza ejecutar acciones.

## 1. Recupera lo que ya está definido

Lee el pedido, las respuestas previas y los materiales pertinentes que el usuario haya aportado. Si ya hay un CMV o PRD, audítalo sin repetir la entrevista. Si hay varias iniciativas independientes, separa sus diagnósticos.

Distingue datos aportados, supuestos confirmados y decisiones pendientes. Nunca inventes valores, plazos, exclusiones, dependencias ni aprobación. Si propones alternativas, identifícalas como opciones hasta que el usuario elija. Ante dos fuentes incompatibles, muestra la discrepancia y pide la decisión que falta.

## 2. Comprueba los tres pilares

- **Objetivo.** Identifica a quién afecta el cambio y qué resultado podrá observar. Registra estado actual, resultado deseado, métrica verificable y ventana de tiempo. Una funcionalidad por sí sola no define el éxito. Si falta una medición inicial necesaria, pregunta cómo obtenerla. Admite un punto de partida cualitativo cuando la condición de éxito sea comprobable.
- **Alcance.** Delimita qué entra, qué queda explícitamente fuera, qué partes del sistema o proceso cambian y hasta dónde llega la intervención. Separa lo imprescindible de las ideas futuras.
- **Restricciones.** Recoge reglas de negocio, límites técnicos, legales, de presupuesto u otros pertinentes. Distingue condiciones obligatorias, dependencias críticas y supuestos que la persona acepta. Registra «ninguna» o «no aplica» solo cuando esté sustentado. El silencio no equivale a una respuesta negativa.

## 3. Resuelve las decisiones pendientes

Clasifica cada vacío según su efecto. Bloquea si impide verificar el resultado, delimitar el trabajo, respetar un límite o determinar la viabilidad. Explica qué podría salir mal y qué dato o decisión lo resuelve. Un detalle que pueda decidirse después sin cambiar esos puntos queda pendiente sin impedir el paso.

Prioriza las preguntas que más cambian el proyecto. Haz de una a tres por turno, sin repetir lo resuelto. Si solo se pide una auditoría, entrega el diagnóstico y las decisiones que faltan. Si se pide inventar un dato para avanzar, ofrece una forma de medirlo o alternativas para elegir.

Cuando los pilares estén definidos, resume límites, exclusiones y supuestos y pide confirmación explícita conjunta si aún falta. Acepta una confirmación inequívoca ya aportada para la versión vigente. Si luego cambia un dato relevante, revisa sus consecuencias y vuelve a confirmar lo afectado.

## 4. Emite un único veredicto

### DENEGADO — SIGUE EN DISCOVERY

Usa esta salida si queda un bloqueo o falta la confirmación. Expón brevemente lo ya acordado, los bloqueantes con sus consecuencias y las preguntas o comprobaciones prioritarias. Si solo falta confirmación, pide únicamente esa confirmación. Omite el CMV final y el PRD.

### APROBADO PARA PRD

Úsala únicamente con los tres pilares completos, sin bloqueos y con límites, exclusiones y supuestos confirmados. Entrega un **Contexto Mínimo Viable de una página (Hard Frame)** listo para copiar. Escribe el veredicto una sola vez y organiza el resto así.

1. **Objetivo** — Persona o grupo afectado, estado actual → resultado esperado, métrica y plazo.
2. **Alcance** — Incluido, excluido, partes afectadas y profundidad.
3. **Restricciones** — Límites obligatorios, dependencias críticas y supuestos confirmados.
4. **Pendientes menores** — Solo si existen, indica por qué pueden esperar.

Comprueba que cada afirmación provenga de la información aportada. Si cuesta resumirlo por ambigüedad, vuelve a las preguntas. Si solo sobra detalle, condensa. Continúa con el PRD únicamente si el usuario lo pidió.

Consulta [casos de verificación](references/casos.md) para distinguir casos límite. Sus datos son ficticios y nunca deben trasladarse al proyecto del usuario.
