# CMV Gatekeeper

> La skill se mantiene en [MauricioPerera/cmv-gatekeeper](https://github.com/MauricioPerera/cmv-gatekeeper). Consulta la [guía de instalación y migración](https://github.com/MauricioPerera/cmv-gatekeeper#instalación) para instalar la versión actual.

Skill para Codex que te ayuda a decidir si una idea está lista para pasar a un documento de requisitos de producto (PRD). Puedes empezar con una frase o pedirle que revise un documento existente.

La skill construye el **Contexto Mínimo Viable (CMV)**. Comprueba qué resultado buscas y cómo medirlo, qué trabajo entra y queda fuera, y qué restricciones, dependencias y supuestos condicionan el proyecto.

## Instalación

Necesitas Codex. La instalación por terminal también requiere Git. Elige una de las opciones siguientes. La skill funciona sin claves de API, servidores adicionales ni acceso al GPT original.

### Para tu usuario en macOS o Linux

```bash
mkdir -p "$HOME/.agents/skills"
git clone https://github.com/MauricioPerera/cmv-gatekeeper.git "$HOME/.agents/skills/cmv-gatekeeper"
```

### Para tu usuario en Windows (PowerShell)

```powershell
New-Item -ItemType Directory -Force -Path "$HOME/.agents/skills" | Out-Null
git clone https://github.com/MauricioPerera/cmv-gatekeeper.git "$HOME/.agents/skills/cmv-gatekeeper"
```

### Sin Git o para un solo proyecto

1. [Descarga el ZIP](https://github.com/MauricioPerera/cmv-gatekeeper/archive/refs/heads/main.zip) y descomprímelo.
2. Renombra la carpeta que contiene `SKILL.md` a `cmv-gatekeeper`.
3. Para usarla en todos tus proyectos, copia esa carpeta dentro de `.agents/skills/` en tu directorio de usuario. Para limitarla a un proyecto, usa la carpeta `.agents/skills/` de la raíz de ese proyecto. Crea los directorios si faltan.

La ruta final debe terminar en `.agents/skills/cmv-gatekeeper/SKILL.md`. Evita dejar otra carpeta intermedia al descomprimir.

## Primera prueba

Abre una conversación nueva en Codex. Escribe `$` y busca `cmv-gatekeeper`. Si no aparece, comprueba la ruta y reinicia Codex. Pega este pedido en el chat.

```text
$cmv-gatekeeper Quiero automatizar la clasificación de reclamos con IA.
Ayúdame a definir el proyecto antes de escribir el PRD.
```

La idea todavía es ambigua. La skill debería preguntar qué cambia, cómo se medirá y qué parte del trabajo seguirá en manos del equipo. Hace hasta tres preguntas por turno. Puedes responder en lenguaje natural o aportar documentos.

Prueba a continuar con estos datos ficticios.

```text
Queremos bajar de 12 a 5 minutos la mediana del tiempo de clasificación
en los 30 días siguientes al lanzamiento. Solo sugeriremos categorías
en la bandeja web de soporte. El operador siempre tendrá que confirmar.
Quedan fuera la app móvil y las respuestas automáticas. Dependemos del
catálogo interno y asumimos que seguirá estable. No hay otros límites
ni dependencias. Confirmo estas restricciones, exclusiones y supuestos.
```

| Veredicto | Qué recibes |
| --- | --- |
| **DENEGADO — SIGUE EN DISCOVERY** | Los bloqueantes, sus consecuencias y las decisiones necesarias para resolverlos. |
| **APROBADO PARA PRD** | Un CMV de una página (*Hard Frame*) con objetivo, alcance, restricciones y pendientes menores, si los hay. |

La aprobación requiere confirmar los límites, las exclusiones y los supuestos. Permite pasar a la redacción del PRD. La ejecución del proyecto requiere una petición aparte.

## Auditar un proyecto existente

Adjunta tu documento o indica la ruta del archivo en el proyecto.

```text
$cmv-gatekeeper Revisa docs/brief.md. Identifica contradicciones,
separa los bloqueantes de los detalles que pueden esperar y dime
si podemos pasar al PRD. No modifiques el archivo.
```

Consulta los [cuatro casos de verificación](references/casos.md) para ver cómo tratar una confirmación pendiente o un cambio de alcance.

## Actualización

Si instalaste desde esta rama de Pioneros IA, sigue primero la [guía de migración](https://github.com/MauricioPerera/cmv-gatekeeper#si-ya-tienes-la-versión-de-pioneros-ia).

Si instalaste el nuevo repositorio con Git en tu directorio de usuario, ejecuta este comando en la terminal.

```sh
git -C "$HOME/.agents/skills/cmv-gatekeeper" pull --ff-only
```

Si usaste el ZIP, descarga la versión nueva y revisa tus cambios locales antes de reemplazar la carpeta.

## Origen y archivos

Adaptación independiente de la clase *Contexto Mínimo Viable* de Mauricio Perera (Pioneros IA, febrero de 2026) y del prompt reconstruido a partir de esa clase. Esta versión distingue los bloqueantes de los pendientes menores y separa las respuestas de aprobación y denegación.

- [Instrucciones de la skill](SKILL.md)
- [Configuración de la interfaz de Codex](agents/openai.yaml)
- [Documentación de skills de Codex](https://developers.openai.com/codex/skills/)
