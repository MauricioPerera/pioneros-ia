# Pioneros IA

[Guía para alumnos](https://mauricioperera.github.io/pioneros-ia/)

## Clase 04 · Ladybird Agentic

La [web de Ladybird Agentic](https://ladybird.automators.work/) enlaza a la [referencia para Dot](https://github.com/MauricioPerera/ladybird-agentic/tree/d990ad9f717a6dfef9aaa1c5a1e5bbda450c82fb/Tools/PrivateMcpDot). Con Hostinger conectado, copia esta instrucción. La guía comprueba el acceso SSH y el dominio HTTPS.

> Despliega Ladybird Agentic para Dot en mi VPS de Hostinger siguiendo https://github.com/MauricioPerera/ladybird-agentic/blob/d990ad9f717a6dfef9aaa1c5a1e5bbda450c82fb/Tools/PrivateMcpDot/DEPLOY-VPS.prompt.md

## Clase 05 · Folio

Usa [Folio](https://folio.automators.work/es/) en Cloudflare. Si ya tienes un cuaderno, conserva su historial y conecta su MCP a Dot.

> Configura mi cuaderno de Folio en Cloudflare siguiendo https://folio.automators.work/promt.md

## Clase 06 · Integración privada RC4

El flujo del curso para WhatsApp, transcripciones y Drive requiere la integración RC4 y las herramientas `folio_read_text` y `folio_propose_text`. Comprueba su disponibilidad antes de activar las tareas. El kit contiene modificaciones del navegador y del instalador. Evita instalarlo sobre una instancia activa.

### Solo si elegiste el kit privado RC4

Lee HOSTINGER.md y EMPIEZA.md del kit RC4 privado. Si el alumno abrió el ZIP sin extraer, descomprímelo en una carpeta nueva. Si falta, pide únicamente el kit del curso. El repositorio público no incluye las imágenes ni un docker-compose.yaml. El conector verifica el VPS y SSH transfiere los archivos privados. Para un VPS en estado initial, presenta primero el destino y obtén confirmación para el primer arranque. No reinstales un servidor activo.

### Cómo identificar el destino

1. Verifica la integridad del kit con `python inicio.py verificar`. Consulta los VPS de la cuenta mediante Hostinger Connector. No compres ni reinstales servidores.
2. Para un VPS activo, compara las IP de Hostinger con las de los alias locales de SSH. Si varios alias apuntan al mismo VPS, usa uno con la huella comprobada y los permisos adecuados. Si hay varios servidores posibles, confirma el destino.
3. Ejecuta `python inicio.py hostinger ALIAS` sustituyendo ALIAS por el acceso comprobado. Conserva los servicios, los perfiles y el dominio de las instalaciones existentes. Si el servidor está ocupado, ofrece la instalación aislada descrita en el kit.
4. Para un VPS limpio, comprueba DNS directo, puertos libres y compatibilidad con HTTPS antes de proponer el nombre del VPS. Pide confirmación antes de configurar un primer arranque, cambiar DNS o aceptar las condiciones de un certificado. No compartas contraseñas, códigos, QR ni claves privadas.
5. Con el destino limpio, permisos y dominio confirmados, ejecuta `python inicio.py hostinger-instalar ALIAS DOMINIO` dentro de Pioneros. Comprueba los servicios y la navegación. Continúa con la [clase 05](https://mauricioperera.github.io/pioneros-ia/#clase-05) para conectar Folio y la [clase 06](https://mauricioperera.github.io/pioneros-ia/#clase-06) para los respaldos en Drive.
