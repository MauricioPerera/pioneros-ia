# Pioneros IA

[Instalación guiada para alumnos](https://mauricioperera.github.io/pioneros-ia/)

Copia la instrucción de tu clase y envíala en el chat indicado. Conserva la conversación de Codex para las tres clases. Las guías de esta carpeta son públicas y no contienen las credenciales ni la configuración privada del instructor.

| Clase | Destino | Guía de la IA |
| --- | --- | --- |
| [04 · Instala Ladybird](https://mauricioperera.github.io/pioneros-ia/#clase-04) | Codex con Hostinger Connector | [Navegador](guias/04.txt) |
| [05 · Conecta Folio](https://mauricioperera.github.io/pioneros-ia/#clase-05) | Codex y Cloudflare | [Memoria](guias/05.txt) |
| [06 · Activa WhatsApp](https://mauricioperera.github.io/pioneros-ia/#clase-06) | Codex, Hostinger Connector, Dot y Drive | [Automatización](guias/06.txt) |

El botón copia el pedido. El agente necesita acceso a las herramientas correspondientes y el alumno debe autorizar sus cuentas. El puente entre Ladybird y Folio requiere autorización propia. Comprueba cada resultado antes de pasar a la clase siguiente.

La clase 04 usa el [Compose del repositorio original](https://github.com/MauricioPerera/ladybird-agentic/blob/2e960601a833663e56eca9bc458f7c4f6ca9b625/docker-compose.yaml). La clase 05 sigue la [guía oficial de Folio](https://folio.automators.work/promt.md) y configura [Avisos de Folio](soporte/eventos/README.md) por separado.

## Versión de Pioneros para las clases 04 a 06

La clase 05 consulta la última versión estable oficial de Folio en cada instalación. La clase 06 prepara el puente del VPS y habilita contexto privado en el MCP externo de Pioneros. Conserva el Folio oficial de la 05 y requiere consentimiento del titular.

- **04.** Cada alumno despliega en su VPS y registra su propio servidor MCP personalizado en ChatGPT. La IA verifica el dominio, aprueba la referencia con el auxiliar oficial `pair.yaml` y abre la pantalla de Google Authenticator. Solo el titular escanea el QR y confirma la vinculación. La prueba final se hace desde Dot. No se comparte ninguna instancia ni cuenta del instructor. El Compose añade diagnóstico, soporte de álbumes y el contrato de eventos v2 de Ladybird. Cada aviso indica la hora de origen y las exclusiones comprobadas. Los adjuntos incluyen la validación del enlace firmado. Al arrancar el servicio, una suscripción activa de Personal y el permiso de eventos permiten recuperar una única pestaña de WhatsApp Web en el VPS. Se conserva la sesión vinculada y no se seleccionan chats. Una sesión vencida requiere vinculación del titular. Si al reiniciar el contenedor el ejecutable extraído no coincide con el manifiesto, se reconstruye desde el paquete local verificado por SHA-256. El árbol nuevo debe superar la comprobación completa antes del arranque. Los perfiles y las claves permanecen en sus volúmenes. La opción LB_REINTENTOS queda vacía en las instalaciones nuevas. Solo para recuperar avisos de adjuntos bloqueados del chat propio, admite hasta 20 huellas SHA-256 del identificador serializado del mensaje, separadas por comas. Requiere entrega previa, suscripción válida, menos de 24 horas y mensaje disponible sin restricciones. La recuperación usa un ID estable por aviso. Nunca publiques las huellas de una instalación. Ejecuta `python soporte/preparar.py` para regenerar el YAML desde la fuente verificada. El adaptador se descarga en el VPS desde una revisión fija y se comprueba con SHA-256.
- **05.** Instalación nueva de Folio en Cloudflare sin importar configuraciones anteriores. La IA crea un único complemento privado con los permisos oficiales de consulta, borradores y sugerencias autorizados. Registrá solo el MCP unificado como «Mi Folio». Si el nombre está ocupado, resolvé el conflicto antes de continuar. Verificá los permisos en Dot y abrí el editor del titular.
- **06.** Codex enlaza Ladybird con el servidor unificado de Mi Folio y comprueba Google Drive. Dot configura las escuchas y renovaciones autorizadas, comprueba las transcripciones en Folio y respalda originales en Drive. Si falla la referencia puede recuperar el enlace sin subir otra copia.

Para verificarlo en un hilo independiente, pregunta por un mensaje antiguo y una nota de voz de un contacto. Compara las fechas y las fuentes que cita Dot. Las coincidencias aproximadas requieren confirmar la identidad. La búsqueda solo cubre mensajes que ya llegaron a Folio.

La clase 05 instala el editor web privado y el servicio de páginas y avisos de Dot fuera de Folio. Seguí [la guía de instalación](guias/05.txt). La edición de páginas es directa. Los aportes siguen el proceso de revisión de Folio.

El [instalador de la mesa](soporte/mesa/install.mjs) incorpora [cinco páginas OKF](soporte/mesa/plantilla.md) al cuaderno nuevo. La tabla de tareas y el Kanban comparten los mismos registros. El paso 11 activa la delegación en la escucha existente y la prueba desde el Kanban web. Una nueva asignación a Dot en «Pendiente» inicia el trabajo interno de bajo riesgo. Dot deja el resultado en «Próximo paso» y mueve la tarjeta a «En revisión». El alumno decide cuándo cerrarla. Las tareas anteriores quedan intactas.

La mesa incluye avance por proyecto y una vista Gastos con barras por categoría y comparación mensual por moneda. Los importes por revisar quedan fuera del resumen.

## Asignaciones de Kanban

Las guías 05 (28) y 06 (14) usan `assignments` en los avisos y en `folio_event_status`. Cada cambio identifica la tarjeta, la acción y la revisión, incluso si no cambia de columna. La comprobación de vigencia contrasta el contenido con la versión actual antes de actuar. Las revisiones anteriores a la actualización sirven para diagnóstico. No se vuelven a entregar.
