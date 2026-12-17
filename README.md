# Pioneros IA

[Abre la guía para alumnos](https://mauricioperera.github.io/pioneros-ia/). En la [clase 04](https://mauricioperera.github.io/pioneros-ia/#clase-04) pulsa **Instalar con IA**. Con Hostinger Connector no tienes que escribir el alias SSH ni el dominio en el formulario.

Este repositorio contiene la guía y el generador de instrucciones. Para instalar, descomprime el kit privado del curso y abre la carpeta Pioneros en Codex. El kit incluye el navegador y los scripts del servidor.

### Instrucción corta para Codex

> Despliega Pioneros en mi VPS de Hostinger siguiendo https://github.com/MauricioPerera/pioneros-ia

### Instrucciones para el agente

Lee HOSTINGER.md y EMPIEZA.md del kit RC4 privado. Si el alumno abrió el ZIP sin extraer, descomprímelo en una carpeta nueva. Si falta, pide únicamente el kit del curso. El repositorio público no incluye las imágenes ni un docker-compose.yaml. El conector verifica el VPS y SSH transfiere los archivos privados. Para un VPS en estado initial, presenta primero el destino y obtén confirmación para el primer arranque. No reinstales un servidor activo.

### Cómo identificar el destino

1. Verifica la integridad del kit con `python inicio.py verificar`. Consulta los VPS de la cuenta mediante Hostinger Connector. No compres ni reinstales servidores.
2. Para un VPS activo, compara las IP de Hostinger con las de los alias locales de SSH. Si varios alias apuntan al mismo VPS, usa uno con la huella comprobada y los permisos adecuados. Si hay varios servidores posibles, confirma el destino.
3. Ejecuta `python inicio.py hostinger ALIAS` sustituyendo ALIAS por el acceso comprobado. Conserva los servicios, los perfiles y el dominio de las instalaciones existentes. Si el servidor está ocupado, ofrece la instalación aislada descrita en el kit.
4. Para un VPS limpio, comprueba DNS directo, puertos libres y compatibilidad con HTTPS antes de proponer el nombre del VPS. Pide confirmación antes de configurar un primer arranque, cambiar DNS o aceptar las condiciones de un certificado. No compartas contraseñas, códigos, QR ni claves privadas.
5. Con el destino limpio, permisos y dominio confirmados, ejecuta `python inicio.py hostinger-instalar ALIAS DOMINIO` dentro de Pioneros. Comprueba los servicios y la navegación. Continúa con la [clase 05](https://mauricioperera.github.io/pioneros-ia/#clase-05) para conectar Folio y la [clase 06](https://mauricioperera.github.io/pioneros-ia/#clase-06) para los respaldos en Drive.
