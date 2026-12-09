<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Icono de la aplicación Sift">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  Una utilidad de escritorio compacta y nativa para macOS, Windows y Linux que permite analizar, limpiar y organizar carpetas sin eliminar nunca archivos de forma permanente.
</p>

<p align="center">
  <a href="https://github.com/helson-lin/sift/actions/workflows/ci.yml"><img src="https://github.com/helson-lin/sift/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/helson-lin/sift/actions/workflows/release.yml"><img src="https://github.com/helson-lin/sift/actions/workflows/release.yml/badge.svg" alt="Release"></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue" alt="Platforms: macOS, Windows, Linux">
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License"></a>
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

Sift combina un motor de sistema de archivos en Go con una interfaz en React dentro de una ventana nativa de [MyGo](https://github.com/egoist/mygo). Analiza todo en local, muestra qué ocupa espacio, recomienda limpiezas conservadoras, ofrece organización automática en segundo plano y previsualiza cualquier cambio antes de aplicarlo.

<p align="center">
  <img src="assets/demo.gif" width="420" alt="Demostración de Sift">
</p>

## Descarga e instalación

Los paquetes precompilados para **macOS**, **Windows** y **Linux** se publican automáticamente en [GitHub Releases](https://github.com/helson-lin/sift/releases):

| Plataforma | Arquitecturas | Paquetes |
|---|---|---|
| **macOS** | Universal (`arm64` + `amd64`) | `sift-<version>.dmg` |
| **Windows** | `amd64`, `arm64` | `sift-setup-<version>-<arch>.exe` (instalador NSIS), `sift-<version>-windows-<arch>-portable.zip` |
| **Linux** | `amd64`, `arm64` | `.deb`, `.rpm`, `.tar.gz` (con `install.sh`) |

> **Nota sobre Linux:** Los paquetes `.deb` y `.rpm` declaran automáticamente las dependencias de GTK y WebKitGTK. Si ejecutas el archivo `.tar.gz`, asegúrate de tener instalados GTK 3 y WebKitGTK (`webkit2gtk-4.1`).

## Características

- **Inicio orientado a discos y Chequeo inteligente** — muestra tarjetas de capacidad de discos montados, Chequeo inteligente en un clic (cachés seleccionados + carpetas frecuentes), análisis profundo (`~`), accesos rápidos y carpetas recientes.
- **Resumen de carpeta y mapa de inactividad** — conteo de archivos y carpetas, tamaño total, desglose por tipo, tamaño de subcarpetas directas y mapa térmico interactivo de 6 meses / 1 año.
- **Recomendaciones conservadoras de limpieza** — instaladores, archivos antiguos, capturas, temporales, carpetas vacías y artefactos de compilación se clasifican como `safe` o `review`.
- **Detección de duplicados** — agrupación por tamaño, hash muestreado y verificación SHA-256 completa para detectar archivos idénticos evitando lecturas innecesarias.
- **Detección de archivos grandes** — muestra los archivos no protegidos de mayor tamaño dentro del ámbito seleccionado.
- **Limpieza rápida por plataforma** — análisis selectivo de cachés de usuario/desarrollo en macOS (excluyendo rutas críticas de Apple) y limpieza rápida de unidad C en Windows.
- **Solo a la Papelera** — los elementos seleccionados se previsualizan y se mueven mediante la API nativa de Papelera del sistema, sin borrado permanente.
- **Organización de carpetas y deshacer** — vista previa por tipo (`by_type`), fecha (`by_date`) o estrategia híbrida (`hybrid`); admite subcarpetas, exclusiones individuales, renombrado seguro sin sobrescrituras y deshacer persistente.
- **Auto-organización en segundo plano y bandeja** — reglas opcionales por carpeta (`auto` o `notify`), filtrado de descargas temporales, comprobación de estabilidad de escritura, controles en barra de menú / bandeja del sistema, notificaciones de escritorio e historial de deshacer por elemento.
- **Interfaz adaptable a pantalla ancha** — escala desde una ventana compacta de `400 px` hasta un espacio de trabajo en dos columnas con panel lateral de ajustes a la derecha (`≥ 780 px`).
- **Ocho idiomas y temas** — inglés, chino simplificado/tradicional, japonés, coreano, alemán, francés y español, además de temas sistema/claro/oscuro y lista blanca persistente.

## Modelo de seguridad

Sift trabaja con archivos reales del usuario, por lo que la seguridad forma parte de la arquitectura y no es solo un aviso final.

1. **El análisis es estrictamente de solo lectura.** Los análisis de carpetas, el Chequeo inteligente y el escaneo de cachés nunca modifican el sistema de archivos.
2. **La selección automática es conservadora.** Solo se marcan automáticamente los elementos `safe`; los elementos `review` siempre requieren confirmación explícita.
3. **Filtrado centralizado de rutas protegidas.** Rutas del sistema, directorios de credenciales, la raíz del usuario y la lista blanca quedan excluidos de recomendaciones y cambios.
4. **La limpieza usa únicamente la Papelera.** En producción se llama a `mygo.Shell.TrashItem`; nunca se usan APIs de eliminación permanente.
5. **Doble comprobación de protección.** Limpieza, organización manual y auto-organización validan las rutas en la vista previa y de nuevo justo antes de aplicar cambios.
6. **La organización es reversible.** Los lotes manuales y movimientos automáticos evitan sobrescribir archivos y guardan historiales independientes para deshacer.
7. **No se siguen enlaces simbólicos.** Tanto el análisis como la organización evitan recorrer enlaces simbólicos.

Todo el análisis se ejecuta localmente, sin servicios remotos ni cuentas de usuario.

## Cómo funciona

### 1. Seleccionar y analizar

Inicia desde una tarjeta de disco, ejecuta **Chequeo inteligente**, arrastra una carpeta a la ventana o elige una en el menú superior. Sift transmite el progreso en tiempo real mientras recopila metadatos, tamaños, clasificaciones y evidencia de duplicados.

### 2. Revisar y limpiar

Filtra recomendaciones, inspecciona archivos grandes y grupos de duplicados (con Vista rápida mediante `Espacio` en macOS) y ajusta la selección. El panel de revisión muestra la vista previa validada por el backend, incluidos los elementos bloqueados.

### 3. Organizar, vigilar y deshacer

Cambia a **Organizar**, elige `by_type`, `by_date` o `hybrid` y revisa la estructura destino antes de aplicarla. Para carpetas como Descargas, añade reglas en **Ajustes → Auto-organización en segundo plano** para clasificar archivos nuevos tras completarse su escritura.

## Requisitos (compilación desde el código fuente)

- **Sistema operativo:** macOS, Windows o Linux
- Versión de [Go](https://go.dev/) indicada en [`go.mod`](../go.mod)
- [Bun](https://bun.sh/)
- Requisitos nativos de [MyGo](https://github.com/egoist/mygo) (Xcode Command Line Tools en macOS; WebView2 en Windows; cabeceras GTK 3 y WebKitGTK en Linux; NSIS `makensis` opcional si generas instaladores de Windows fuera de Windows)

## Desarrollo

Instalar dependencias:

```bash
bun install
go mod download
```

Iniciar la aplicación nativa con recarga rápida de Vite:

```bash
bun run dev
```

El servidor frontend usa `http://localhost:5173`. Para ejecutar solo el frontend:

```bash
bun run dev:web
```

Los métodos y eventos nativos no están disponibles cuando el frontend se ejecuta sin la capa nativa de MyGo.

### Comandos comunes

| Tarea | Comando |
|---|---|
| Aplicación nativa con Vite HMR | `bun run dev` |
| Frontend independiente | `bun run dev:web` |
| Comprobación de tipos TypeScript | `bun run typecheck` |
| Compilación de producción frontend | `bun run build:web` |
| Regenerar bindings Go→TypeScript | `GOFLAGS=-buildvcs=false bun run generate` |
| Pruebas del backend | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Comprobación de compilación Go | `go build -buildvcs=false ./...` |
| Compilar para la plataforma actual | `bun run build` |
| Compilar `.dmg` universal de macOS | `bun run build:mac` |
| Compilar paquetes Windows `amd64` | `bun run build:win` |
| Compilar paquetes Linux `amd64` | `bun run build:linux` |

`mygo build` escribe los paquetes generados en `build/`.

## CI/CD y Releases

- **Integración continua ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml))**: se ejecuta en cada push o Pull Request hacia `main`. El job `verify` comprueba el build del frontend, las pruebas de Go, la sincronización de `src/mygo.ts` y la compilación cruzada para `darwin`, `windows` y `linux` (`amd64` y `arm64`). Después, la matriz `build` genera paquetes nativos en `macos-latest` (`darwin/universal`), `windows-latest` (`windows/amd64,windows/arm64`) y `ubuntu-latest` (`linux/amd64,linux/arm64`) y los sube como artefactos.
- **Releases automatizadas ([`.github/workflows/release.yml`](../.github/workflows/release.yml))**: se activan al hacer push de una etiqueta `v*` (p. ej., `git tag v0.2.0 && git push origin v0.2.0`) o manualmente mediante `workflow_dispatch`. Compila los paquetes versionados macOS `.dmg`, Windows NSIS `.exe` + `.zip` portable y Linux `.deb` / `.rpm` / `.tar.gz`, genera `SHA256SUMS.txt` y los publica en GitHub Releases.

## Arquitectura

```text
main.go / tray.go / thumb.go  Ciclo de vida MyGo, puente nativo, bandeja/notificaciones, miniaturas
window_windows.go / _other.go Configuración de ventana sin marco / barra de título por OS
internal/model                Contratos Go compartidos de petición/respuesta/evento
internal/config               Configuración persistida y filtro de rutas protegidas
internal/scanner              Escaneo concurrente de solo lectura, cachés, Chequeo inteligente, volúmenes, hashes
internal/analyzer             Puntuación de limpieza, informes y orquestación de Chequeo inteligente
internal/cleaner              Validación de vista previa y adaptador de Papelera del sistema
internal/organizer            Planes previos, aplicación, renombrado seguro e historial de deshacer
internal/watcher              Motor desacoplado de vigilancia en segundo plano y sonda de estabilidad
src/App.tsx                   Orquestación principal de flujos y estado
src/hooks                     Hooks de escaneo, limpieza, organización, vigilancia y avisos
src/components                Vistas de inicio, espacio de trabajo, listas, pie y ajustes
src/i18n                      Contrato estricto de mensajes y ocho traducciones completas
src/index.css                 Tokens claro/oscuro, diseño responsive y primitivas compartidas
src/mygo.ts                   Bindings nativos generados (no editar manualmente)
```

### Bindings generados

No edites `src/mygo.ts` manualmente. Regenera el archivo cada vez que cambie un método exportado de `Sift`, una declaración de evento o un modelo compartido en `internal/model/types.go`:

```bash
GOFLAGS=-buildvcs=false bun run generate
```

Confirma los bindings regenerados junto con los cambios en Go y ejecuta las comprobaciones de backend y frontend.

## Configuración y datos locales

Sift guarda la configuración y el historial en el directorio de datos de usuario de MyGo (con respaldo en `~/Library/Application Support/Sift` en macOS):

- `config.json` — idioma, tema, lista blanca, umbrales de análisis y reglas de vigilancia.
- `organize_history.json` — lotes recientes de organización manual (hasta 20) para deshacer.
- `auto_organize_history.json` — movimientos recientes de auto-organización (hasta 100) para deshacer elemento por elemento.

`dist/`, `build/` y `.mygo/` contienen artefactos generados y no forman parte del código fuente.

## Verificación

Tras realizar cambios entre capas, ejecuta:

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

Regenera primero los bindings si cambió la interfaz nativa. Los cambios de UI también deben comprobarse en la ventana nativa a su ancho mínimo de `400 px`, en los puntos de ruptura anchos (`780 px` / `900 px`), en temas claro/oscuro y con navegación por teclado.

## Contribuir

Lee [`AGENTS.md`](../AGENTS.md) antes de realizar cambios. Define los invariantes de seguridad, las reglas de código generado, los requisitos de localización, las restricciones de tema y la matriz de verificación.
