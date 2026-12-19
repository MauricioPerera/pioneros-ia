# Avisos de Folio

Complemento privado de Pioneros, independiente del editor y del Worker oficial de Folio. Sigue la [guía de la clase 05](../../guias/05.txt) para instalarlo con tu agente en tu cuenta. Necesitas un cuaderno en Cloudflare Artifacts, una cuenta con acceso a Workers, D1, KV y Queues y un Dot con MCP Events y tareas recurrentes.

## Qué recibe Dot

Cada envío a la rama main del repositorio del cuaderno activa una entrega de Cloudflare. Un envío puede incluir varios commits. La cola recibe el evento de Artifacts con sus metadatos Git. El Worker solo guarda las revisiones anterior y nueva, la cantidad de commits, el indicador de truncamiento y datos de entrega. El aviso firmado lleva esa información a Dot. El contenido de las fichas se consulta con el complemento oficial y sus permisos. Los cambios de páginas que el MCP oficial no permite leer pueden generar un aviso sin detalles. Un cambio local aún sin sincronizar no llega a Artifacts.

## Operación

Desde una copia privada de esta carpeta por cuaderno, con Node y la sesión de Wrangler del titular, el agente ejecuta los siguientes comandos. CONFIG es la ruta absoluta del wrangler.local.json de Folio. El archivo generado en la carpeta de avisos pertenece al conector. Mantén ambos fuera de Git.

```sh
npm ci
node install.mjs "CONFIG"
node install.mjs "CONFIG" approve ID
node install.mjs "CONFIG" status
```

Aprueba solo el identificador de la solicitud de ChatGPT que acabas de abrir en el Worker de avisos. El paso de aprobación caduca en diez minutos. La autenticación usa OAuth y PKCE. El receptor verificado se almacena en D1 junto a su secreto de firma, por lo que el acceso administrativo a esta base debe quedar restringido al titular. El Worker no necesita acceso a los archivos de Folio.

La herramienta folio_event_status informa de la vigencia y la última entrega. Dot debe ejecutar folio_renew_events cada 12 horas. Una renovación válida vuelve a comprobar el desafío del receptor antes de dar otras 24 horas. Si el receptor caduca hace falta una nueva suscripción. No basta con reactivar la tarea.

Los avisos se entregan al recibir el evento. Cada cinco minutos el Worker reintenta entregas pendientes en su propia base y limpia registros caducados. No consulta periódicamente el cuaderno. El identificador del evento se mantiene al reintentar. Dot debe evitar procesar dos veces la misma revisión y generar cambios en respuesta a sus propias escrituras. Las entregas completadas se retienen 30 días. Las pendientes permanecen hasta su entrega.

Para detener los avisos, cancela la escucha y la renovación en Dot. Si vas a desconectar definitivamente el servicio, elimina también la suscripción de Artifacts de la cola de avisos para detener la entrada y revisa la retención de su D1 y KV. Conserva los recursos del cuaderno oficial.

[Suscripciones de eventos de Cloudflare Artifacts](https://developers.cloudflare.com/artifacts/guides/event-subscriptions/)
