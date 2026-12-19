# Folio como centro de trabajo

## Instrucción para el agente

En mi Folio, creá estas cinco páginas de ejemplo con sus identificadores exactos. Revisá antes si existen los identificadores y detenete si hay colisiones. Usá folio_pages_list para obtener la revisión vigente antes de cada alta y folio_page_create con id, title y body. Conservá los bloques folio-db dentro del cuerpo sin añadir una segunda tabla. Verificá con folio_page_read y devolveme el enlace a Mesa de trabajo. No ejecutes los encargos de ejemplo ni conectes otras cuentas.

## Práctica

1. En Tareas y Kanban, alterná entre Tabla y Kanban. Agrupá por prioridad y después por urgencia. Revisá las dependencias de la grabación.
2. Pedile a Dot que busque compromisos en las fuentes autorizadas de un proyecto. Primero revisá sus propuestas. Compará la fuente y el acuerdo antes de sumar tareas. Conservá la referencia al original, sin copiar conversaciones enteras.
3. Delegá una tarea concreta. Pedí que el agente registre el resultado y cambie únicamente su tarjeta a En revisión. Verificá el entregable antes de marcar Hecho.
4. Enlazá otra página del cuaderno mediante una ruta relativa terminada en .md. Para otro cuaderno, usá su enlace privado y comprobá el acceso desde una cuenta autorizada.
5. Para una copia independiente, definí el repositorio privado, la frecuencia y quién puede restaurarla. Compará la revisión restaurada con el original. Las credenciales y los servicios externos requieren un plan aparte.

## Páginas para crear

### Proyectos

Identificador del MCP `cartera-pioneros`

````markdown
[Mesa de trabajo](mesa-pioneros.md) · [Tareas y Kanban](tareas-pioneros.md)

Cada proyecto tiene un resultado verificable. Abrí una tarea para ver quién la lleva y qué hace falta para cerrarla.

```folio-db
{"version":1,"id":"proyectos","name":"Proyectos","view":"table","group":"status","sort":null,"filters":[],"fields":[{"id":"title","name":"Proyecto","type":"text"},{"id":"status","name":"Estado","type":"select","options":["Pendiente","En curso","En revisión","Hecho"]},{"id":"owner","name":"Responsable","type":"text"},{"id":"meta","name":"Resultado esperado","type":"text"}]}
{"id":"clase","title":"Clase 05","status":"En curso","owner":"Por asignar","meta":"Grabar el recorrido completo desde la landing."}
{"id":"continuidad","title":"Continuidad del cuaderno","status":"Pendiente","owner":"Por asignar","meta":"Restaurar una copia privada y comprobar la revisión."}
```
````

### Tareas y Kanban

Identificador del MCP `tareas-pioneros`

````markdown
[Mesa de trabajo](mesa-pioneros.md) · [Proyectos](cartera-pioneros.md) · [Encargos](encargos-pioneros.md)

Cambiá a Tabla para ordenar y filtrar. Usá el tablero para mover las mismas tareas. La prioridad indica impacto y la urgencia indica cuándo hay que actuar.

```folio-db
{"version":1,"id":"tareas","name":"Tareas","view":"board","group":"status","sort":null,"filters":[],"fields":[{"id":"title","name":"Tarea","type":"text"},{"id":"status","name":"Estado","type":"select","options":["Pendiente","En curso","En revisión","Hecho"]},{"id":"priority","name":"Prioridad","type":"select","options":["Alta","Media","Baja"]},{"id":"urgency","name":"Urgencia","type":"select","options":["Hoy","Antes de grabar","Esta semana","Sin fecha"]},{"id":"owner","name":"Responsable","type":"text"},{"id":"project","name":"Proyecto","type":"relation","target":"cartera-pioneros/proyectos"},{"id":"next","name":"Próximo paso","type":"text"}]}
{"id":"guion","title":"Revisar el guion antes de grabar","status":"Pendiente","priority":"Alta","urgency":"Antes de grabar","owner":"Por asignar","project":["clase"],"next":"Comparar los pasos con el informe."}
{"id":"revision","title":"Comprobar fuentes del informe","status":"Pendiente","priority":"Alta","urgency":"Antes de grabar","owner":"Dot","project":["clase"],"next":"Entregar una nota con las fuentes comprobadas."}
{"id":"grabar","title":"Grabar la clase 05","status":"Pendiente","priority":"Alta","urgency":"Sin fecha","owner":"Por asignar","project":["clase"],"next":"Esperar el guion y la revisión de fuentes.","_task":{"after":["guion","revision"]}}
{"id":"movil","title":"Verificar la sincronización móvil","status":"Pendiente","priority":"Alta","urgency":"Sin fecha","owner":"Codex","project":["clase"],"next":"Comprobar en ambos tamaños y adjuntar evidencia."}
{"id":"informe","title":"Validar el informe de instalación","status":"Pendiente","priority":"Media","urgency":"Sin fecha","owner":"Por asignar","project":["clase"],"next":"Revisar el informe de Dot y sus enlaces."}
{"id":"respaldo","title":"Definir el destino de la copia privada","status":"Pendiente","priority":"Alta","urgency":"Sin fecha","owner":"Por asignar","project":["continuidad"],"next":"Elegir repositorio privado y frecuencia."}
{"id":"restaurar","title":"Ensayar la restauración","status":"Pendiente","priority":"Alta","urgency":"Sin fecha","owner":"Por asignar","project":["continuidad"],"next":"Comparar revisión y archivos de la copia.","_task":{"after":["respaldo"]}}
```
````

### Seguimiento de agentes

Identificador del MCP `encargos-pioneros`

````markdown
[Mesa de trabajo](mesa-pioneros.md) · [Tablero de tareas](tareas-pioneros.md)

## Registro de entregas

Para cada tarea delegada anotá el agente, la fecha y el enlace a su entrega. Si falta un dato, dejá una pregunta concreta. El estado se guarda únicamente en el tablero.
````

### Mesa de trabajo

Identificador del MCP `mesa-pioneros`

````markdown
## Gastos

[Abrí Gastos](gastos-pioneros.md) o enviá a Dot una foto con «Registrá este gasto». El resumen compara por mes y categoría sin mezclar monedas.

## Antes de grabar

Abrí [Tareas y Kanban](tareas-pioneros.md) y filtrá por urgencia «Antes de grabar». La grabación depende del guion y la comprobación de fuentes.

## Proyectos y entregas

- [Proyectos de Pioneros](cartera-pioneros.md) reúne los objetivos y sus resultados.
- [Seguimiento de agentes](encargos-pioneros.md) guarda la evidencia de Dot y Codex.

## Convertir conversaciones en tareas

Pedile a Dot «Revisá los acuerdos de la clase en las fuentes que tenés autorizadas. Proponeme tareas con responsable, fecha y enlace al mensaje original. Si ya hay una tarea, mostrame qué cambió».

Usá el contexto privado de WhatsApp y los correos autorizados. Conservá solo el acuerdo y el enlace. Si dos fuentes discrepan, dejá la fecha pendiente de revisión.

## Otro cuaderno

Pegá aquí un enlace privado desde el otro cuaderno. Cada cuaderno mantiene sus propios permisos. Los vínculos internos de este cuaderno se pueden recorrer desde Enlaces entrantes.

## Respaldo

El historial de Git permite revisar cambios. La copia independiente todavía requiere un destino privado, una frecuencia y una prueba de restauración. Seguí esas tareas en el tablero.
````

### Gastos

Identificador del MCP `gastos-pioneros`

````markdown
[Mesa de trabajo](mesa-pioneros.md)

Pasale la foto a Dot. Revisá aquí los importes dudosos antes de marcarlos como registrados. El resumen usa el registro completo y excluye las filas por revisar.

```folio-db
{"version":1,"id":"gastos","name":"Comprobantes","view":"table","group":"status","filters":[],"sort":{"field":"date","dir":"desc"},"fields":[{"id":"title","name":"Comercio","type":"text"},{"id":"date","name":"Fecha","type":"date"},{"id":"total","name":"Total","type":"number"},{"id":"currency","name":"Moneda","type":"text"},{"id":"category","name":"Categoría","type":"select","options":["Alimentación","Transporte","Tecnología","Servicios","Hogar","Salud","Otros"]},{"id":"status","name":"Estado","type":"select","options":["Por revisar","Registrado"]},{"id":"invoice","name":"Folio","type":"text"},{"id":"detail","name":"Concepto","type":"text"},{"id":"source","name":"Enlace","type":"text"}]}
```
````
