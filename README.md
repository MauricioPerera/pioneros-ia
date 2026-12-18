# Pioneros IA

[Instalación guiada para alumnos](https://mauricioperera.github.io/pioneros-ia/)

Copia la instrucción de tu clase y envíala en el chat indicado. Conserva la conversación de Codex para las clases 04 y 05. Las guías de esta carpeta son públicas y no contienen las credenciales ni la configuración privada del instructor.

| Clase | Destino | Guía de la IA |
| --- | --- | --- |
| [04 · Instala Ladybird](https://mauricioperera.github.io/pioneros-ia/#clase-04) | Codex con Hostinger Connector | [Navegador](guias/04.txt) |
| [05 · Conecta Folio](https://mauricioperera.github.io/pioneros-ia/#clase-05) | Codex y Cloudflare | [Memoria](guias/05.txt) |
| [06 · Activa WhatsApp](https://mauricioperera.github.io/pioneros-ia/#clase-06) | Dot con eventos MCP, Folio y Drive | [Automatización](guias/06.txt) |

El botón copia el pedido. El agente necesita acceso a las herramientas correspondientes y el alumno debe autorizar sus cuentas. El puente entre Ladybird y Folio requiere autorización propia. Comprueba cada resultado antes de pasar a la clase siguiente.

La clase 04 usa el [Compose del repositorio original](https://github.com/MauricioPerera/ladybird-agentic/blob/352147177a652172ce835a78b4c9c0ab4ce7ab1e/docker-compose.yaml). La clase 05 sigue la [guía oficial de Folio](https://folio.automators.work/promt.md).

## Versión de Pioneros para las clases 04 a 06

La revisión 8 de las guías 04, 05 y 06 usa Ladybird Agentic `e40cf58` y Folio 0.12.0 para Pioneros sobre Folio Cloudflare 0.11.0 con `pioneros-textos` 1.2.0. Cada alumno conecta sus cuentas. La instalación conserva los permisos de cada conexión y mantiene desactivada la conservación de mensajes temporales hasta recibir autorización expresa.

- **04.** Cada alumno despliega en su VPS y registra su propio servidor MCP personalizado en ChatGPT. La IA verifica el dominio, aprueba la referencia con el auxiliar oficial `pair.yaml` y abre la pantalla de Google Authenticator. Solo el titular escanea el QR y confirma la vinculación. La prueba final se hace desde Dot. No se comparte ninguna instancia ni cuenta del instructor. El Compose añade diagnóstico y soporte de álbumes. Ejecuta `python soporte/preparar.py` para regenerar el YAML desde la fuente verificada. El adaptador se descarga en el VPS desde una revisión fija y se comprueba con SHA-256.
- **05.** El instalador conserva el historial de las versiones 1.0.0 y 1.1.0. Los mensajes nuevos, transcripciones y referencias quedan en D1 privado sin cambios en Git. Dot puede consultar el historial por contenido, contacto, tipo e ID. La revisión 7 incorpora búsqueda por palabras en mensajes y transcripciones históricos y nuevos. Verificá `contexto.busquedaContenido` en el contrato de Dot incluso si ya tenés 0.12.0. El cuaderno muestra los proyectos y acuerdos. Las propuestas para modificar borradores requieren confirmación del titular. Abrí el editor con `npm run editor` desde la carpeta actualizada. Conservá copias verificadas de Git, D1 y la instalación privada.
- **06.** Dot configura las escuchas y renovaciones autorizadas, comprueba las transcripciones en Folio y respalda originales en Drive. Si falla la referencia puede recuperar el enlace sin subir otra copia.

Para verificarlo en un hilo independiente, pregunta por un mensaje antiguo y una nota de voz de un contacto. Compara las fechas y las fuentes que cita Dot. Las coincidencias aproximadas requieren confirmar la identidad. La búsqueda solo cubre mensajes que ya llegaron a Folio.
