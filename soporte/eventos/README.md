# Folio para Dot

Registrá únicamente el servidor que imprime este instalador, con el nombre **Mi Folio**. La [guía de la clase 05](../../guias/05.txt) detalla los pasos. El Worker externo usa los módulos oficiales de autorización y del protocolo MCP de la distribución verificada. Comparte el cuaderno y la tabla de conexiones del proyecto oficial. Usa su propio almacenamiento de OAuth y su propia cola.

En esta carpeta, con la configuración oficial como CONFIG, ejecutá los comandos en orden.

1. Ejecutá `npm ci` y `node install.mjs CONFIG install` después de instalar el editor privado.
2. Registrá en ChatGPT solo el MCP resultante. Aprobá el identificador en Folio para escritura y sugerencias siguiendo la guía.
3. Ejecutá `node install.mjs CONFIG enable ID` para habilitar páginas y avisos en esa misma conexión. Actualizá las herramientas. La edición de páginas es directa. Los aportes requieren revisión.
4. Pedí a Dot que se suscriba y verificá `node install.mjs CONFIG status`. El webhook recibe metadatos de Git. Dot consulta los cambios mediante el mismo complemento. Mantené D1 y KV privados.

La herramienta folio_event_status informa de la vigencia y las diez entregas más recientes. Cada aviso incluye las páginas modificadas (pages) y los cambios de estado de tarjetas (moves) entre ambas revisiones de Git. Los títulos se consultan con folio_page_read. El indicador partial señala resultados incompletos. Si varias revisiones llegan juntas, seguí la cadena before y revision de recent en orden cronológico para conservar los estados intermedios. Dot debe ejecutar folio_renew_events cada 12 horas. Una renovación válida vuelve a comprobar el desafío del receptor antes de dar otras 24 horas. Si el receptor caduca hace falta una nueva suscripción. No basta con reactivar la tarea.

## Delegación desde Kanban

La guía de la clase 05 configura la regla en la escucha de Dot después de preparar la mesa. El Worker avisa de cada revisión. Un cambio de responsable en `tareas-pioneros` puede tener `moves: []`. Dot lee la tabla, compara IDs, responsables y estados con la revisión anterior y procesa las nuevas asignaciones pendientes una sola vez. La base inicial evita ejecutar tareas de ejemplo. La prueba del paso 11.3 exige actividad de Dot, ambos cambios de estado y una entrega contrastada con el informe.

## Entrega y renovación

Los avisos se entregan al recibir el evento. Cada cinco minutos el Worker reintenta entregas pendientes en su propia base y limpia registros caducados. No consulta periódicamente el cuaderno. El identificador del evento se mantiene al reintentar. Dot debe evitar procesar dos veces la misma revisión y generar cambios en respuesta a sus propias escrituras. Las entregas completadas se retienen 30 días. Las pendientes permanecen hasta su entrega.

Para detener los avisos, cancela la escucha y la renovación en Dot. Si vas a desconectar definitivamente el servicio, elimina también la suscripción de Artifacts de la cola de avisos para detener la entrada y revisa la retención de su D1 y KV. Conserva los recursos del cuaderno oficial.

[Suscripciones de eventos de Cloudflare Artifacts](https://developers.cloudflare.com/artifacts/guides/event-subscriptions/)
