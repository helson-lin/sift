<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Icono de la aplicación Sift">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  Una utilidad nativa y compacta para macOS diseñada para entender, limpiar y ordenar carpetas sin eliminar archivos de forma permanente.
</p>

<p align="center">
  <a href="../README.md">English</a> ·
  <a href="README.zh-CN.md">简体中文</a> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.fr.md">Français</a> ·
  <strong>Español</strong>
</p>

Sift combina un motor de sistema de archivos en Go con una interfaz en React dentro de una ventana nativa de [MyGo](https://github.com/egoist/mygo). Escanea localmente, explica qué ocupa espacio, recomienda candidatos de limpieza de forma conservadora y previsualiza cualquier operación que realice cambios antes de ejecutarla.

## Características

- **Resumen de carpeta** — conteo de archivos y directorios, tamaño total, desglose por tipo, tamaño de elementos directos y mapa de inactividad.
- **Recomendaciones conservadoras de limpieza** — instaladores, archivos antiguos, capturas de pantalla, temporales, carpetas vacías y artefactos de compilación se clasifican como `safe` (Seguro) o `review` (Revisar).
- **Detección de duplicados** — agrupación por tamaño, hashing muestreado y verificación SHA-256 completa para identificar archivos idénticos evitando lecturas innecesarias.
- **Descubrimiento de archivos grandes** — muestra los archivos no protegidos más grandes dentro de la carpeta seleccionada.
- **Escaneo de cachés de macOS** — inspecciona una selección cuidada de cachés de usuario, registros y cachés de compilación/paquetes de desarrollo excluyendo ubicaciones críticas de Apple.
- **Limpieza solo a la Papelera** — los elementos seleccionados se previsualizan y se mueven mediante la API de la Papelera de macOS, nunca se borran permanentemente.
- **Organización de carpetas** — previsualiza la organización por tipo (`by_type`), por fecha (`by_date`) o híbrida (`hybrid`); admite exclusiones por archivo, renombrado seguro ante conflictos y deshacer.
- **Comodidades nativas** — arrastrar y soltar, selector nativo de carpetas, mostrar en Finder, Vista rápida (Quick Look), progreso en vivo y cancelación.
- **Personalización** — temas del sistema/claro/oscuro, umbrales de análisis configurables, control de archivos ocultos y lista blanca persistente.
- **Ocho idiomas** — inglés, chino simplificado, chino tradicional, japonés, coreano, alemán, francés y español, además de detección automática del idioma del sistema.

## Modelo de seguridad

Sift trabaja con archivos reales del usuario, por lo que la seguridad forma parte de la arquitectura y no es un simple diálogo de confirmación añadido al final.

1. **El escaneo es estrictamente de solo lectura.** Los escaneos de carpetas y el escaneo integrado de cachés nunca modifican el sistema de archivos.
2. **La selección automática es conservadora.** Solo los candidatos clasificados como `safe` se seleccionan automáticamente; los elementos `review` requieren siempre una elección explícita.
3. **Las rutas protegidas se filtran de forma centralizada.** Ubicaciones del sistema, directorios de credenciales, la raíz del directorio personal y las rutas de la lista blanca quedan excluidas de recomendaciones y cambios.
4. **La limpieza usa solo la Papelera.** En producción se invoca `mygo.Shell.TrashItem`; no se utilizan APIs de borrado permanente.
5. **Doble verificación de protección.** Tanto la limpieza como la organización validan cada ruta durante la vista previa y nuevamente justo antes de ejecutar cambios.
6. **La organización es reversible.** Sift genera un plan simulado, evita sobrescrituras, registra los movimientos exitosos y guarda el historial reciente para deshacer.
7. **No se siguen enlaces simbólicos.** Los escaneos y la organización evitan recorrer directorios enlazados y posibles escapes de ruta.

Todo el análisis lo realiza la aplicación local. Este repositorio no contiene ningún servicio remoto de análisis ni sistema de cuentas.

## Cómo funciona

### 1. Seleccionar y escanear

Arrastra una carpeta a la ventana, elige una con el selector nativo, usa un acceso rápido como Descargas o Escritorio, o inicia el escaneo curado de cachés de macOS. Sift muestra el progreso en tiempo real mientras recopila metadatos, tamaños de carpetas, clasificaciones y evidencias de duplicados.

### 2. Revisar y limpiar

Filtra recomendaciones, inspecciona archivos grandes y grupos de duplicados, usa Vista rápida (Espacio) cuando lo necesites y selecciona las rutas deseadas. El panel de revisión muestra la vista previa validada por el backend, incluidos los elementos bloqueados, antes de mover nada a la Papelera.

### 3. Ordenar y deshacer

Cambia a Ordenar, elige `by_type`, `by_date` o `hybrid` y revisa el árbol de destino generado. Desmarca lo que deba permanecer en su lugar, aplica el plan y usa la acción persistente de deshacer si el resultado no es el esperado.

## Requisitos

- macOS
- Versión de [Go](https://go.dev/) declarada en [`go.mod`](../go.mod)
- [Bun](https://bun.sh/)
- Los requisitos nativos de desarrollo de macOS necesarios para MyGo

Sift está diseñado deliberadamente para macOS. El repositorio contiene scripts de desarrollo para iOS y Android generados por MyGo, pero Finder, Vista rápida, la Papelera, el descubrimiento de cachés y las reglas de rutas son específicas de macOS; esos objetivos móviles no están soportados.

## Desarrollo

Instalar dependencias:

```bash
bun install
go mod download
```

Iniciar la aplicación nativa con recarga en caliente de Vite:

```bash
bun run dev
```

El servidor de desarrollo frontend usa `http://localhost:5173`. Para ejecutar solo ese servidor:

```bash
bun run dev:web
```

Los métodos y eventos nativos no están disponibles cuando el frontend se ejecuta sin el contenedor MyGo.

### Comandos comunes

| Tarea | Comando |
|---|---|
| Aplicación nativa con Vite HMR | `bun run dev` |
| Frontend independiente | `bun run dev:web` |
| Comprobación de tipos TypeScript | `bun run typecheck` |
| Compilación de producción frontend | `bun run build:web` |
| Regenerar bindings Go→TypeScript | `GOFLAGS=-buildvcs=false bun run generate` |
| Pruebas de backend | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Comprobación de compilación Go | `go build -buildvcs=false ./...` |
| Compilación de la aplicación nativa | `bun run build` |

`bun run build` ejecuta `mygo build` y guarda el resultado en `build/`. Los detalles de empaquetado dependen de la CLI de MyGo instalada y de la plataforma destino.

## Arquitectura

```text
main.go / thumb.go          Ciclo de vida MyGo, puente nativo, eventos, diálogos, API de miniaturas
internal/model              Contratos Go compartidos de solicitudes/respuestas/eventos
internal/config             Configuración persistente y verificador de rutas protegidas
internal/scanner            Escaneo concurrente de solo lectura, cachés, hashing y clasificación
internal/analyzer           Puntuación de limpieza y generación de reportes
internal/cleaner            Validación de vista previa y adaptador inyectado de Papelera macOS
internal/organizer          Planes simulados, aplicación, manejo de conflictos y deshacer persistente
src/App.tsx                 Flujo de trabajo y orquestación de estado del frontend
src/components              Vistas de escaneo, limpieza, organización, pie de página y ajustes
src/i18n                    Contrato estricto de mensajes y ocho traducciones completas
src/index.css               Tokens claro/oscuro y primitivas de controles compartidas
src/mygo.ts                 Bindings nativos generados automáticamente
```

El flujo principal de escaneo es:

```text
React UI → binding generado de MyGo → servicio Sift → scanner → analyzer → ScanReport
```

La limpieza y la organización utilizan interfaces separadas de vista previa/plan y ejecución para revalidar el estado actual del sistema de archivos y la protección antes de modificar nada.

### Bindings generados

No edites `src/mygo.ts` manualmente. Regenéralo cada vez que cambie un método exportado de `Sift`, una declaración/tipo de evento o un modelo compartido en `internal/model/types.go`:

```bash
GOFLAGS=-buildvcs=false bun run generate
```

Incluye el binding regenerado en el mismo commit que el cambio en Go y ejecuta las comprobaciones de backend y frontend.

## Configuración y datos locales

Sift guarda los datos en el directorio de datos de usuario de MyGo, con respaldo en:

```text
~/Library/Application Support/Sift
```

El directorio contiene:

- `config.json` — idioma, tema, lista blanca y reglas de análisis.
- `organize_history.json` — lotes recientes de organización exitosos usados para deshacer.

Los artefactos generados residen en `dist/`, `build/` y `.mygo/`; estos directorios no forman parte del código fuente.

## Verificación

Para un cambio entre capas:

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

Ejecuta primero la generación de bindings si cambió la interfaz nativa. Los cambios de UI también deben comprobarse en la ventana nativa real con su ancho mínimo de 400 px, en temas claro y oscuro, y con navegación por teclado cuando aplique.

Actualmente el repositorio no cuenta con un corredor de pruebas de frontend. La automatización del backend consiste en una prueba de integración que cubre el escaneo/análisis normal, protección, duplicados, Papelera simulada, organización y deshacer; el cableado nativo de ventana, objetivos de caché, eventos, cancelación, miniaturas y comportamiento visual requieren verificación específica.

## Contribuir

Lee [`AGENTS.md`](../AGENTS.md) antes de realizar cambios. Define las invariantes de seguridad del repositorio, las reglas de código generado, los requisitos de localización, las restricciones de tema y la matriz de verificación según el tipo de cambio.
