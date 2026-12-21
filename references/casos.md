# Casos de verificación

## Idea vaga

«Quiero automatizar los reclamos con IA.»

**DENEGADO — SIGUE EN DISCOVERY**

Falta definir el resultado y el tramo del proceso. ¿Qué problema sufren hoy y cómo lo miden? ¿Qué cambio esperan y en qué plazo? ¿Qué pasos deberían seguir en manos del equipo?

## Caso completo

«Confirmo los límites, exclusiones y supuestos siguientes. En 30 días desde el lanzamiento queremos reducir de 12 a 5 minutos la mediana de clasificación de reclamos por el equipo de soporte. Solo agregamos sugerencias de categoría en la bandeja web. Sin cambios en móvil ni respuestas automáticas. El operador siempre confirma. Usamos el catálogo interno existente y asumimos que seguirá estable. No hay otras restricciones ni dependencias. El color del botón se decide después.»

**APROBADO PARA PRD**

- **Objetivo** — Soporte reduce la mediana de clasificación de reclamos de 12 a 5 minutos en los 30 días siguientes al lanzamiento.
- **Alcance** — Solo sugerir categorías en la bandeja web. Quedan fuera móvil y respuestas automáticas.
- **Restricciones** — El operador confirma cada clasificación. Se depende del catálogo interno y se asume que seguirá estable.
- **Pendiente menor** — El color del botón puede decidirse durante el diseño sin afectar el alcance.

## Falta de confirmación

Repite el caso completo sustituyendo la primera frase por «Este es un borrador sin validar». El resultado esperado es DENEGADO. Resume los límites, exclusiones y supuestos y pide confirmación en una sola pregunta. Tras una confirmación explícita, aprueba sin repetir la entrevista.

## Cambio contradictorio

Después de aprobar el caso completo, el usuario añade «También debe responder automáticamente, pero mantén todas las exclusiones». El resultado esperado es DENEGADO. Señala la contradicción y pregunta si las respuestas automáticas entran o siguen excluidas. Revisa los límites afectados antes de aprobar de nuevo.

## Procedencia

Adaptación independiente de la clase Contexto Mínimo Viable de Mauricio Perera (Pioneros IA, 4 de febrero de 2026) y del prompt reconstruido a partir de ella. La priorización de preguntas y las dos salidas separadas son ajustes de esta versión.
