<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Sift 应用图标">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  一款小巧原生的跨平台桌面工具（支持 macOS、Windows 与 Linux），用于洞察、清理和整理文件夹，且永不永久删除用户文件。
</p>

<p align="center">
  <a href="https://github.com/helson-lin/sift/actions/workflows/ci.yml"><img src="https://github.com/helson-lin/sift/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/helson-lin/sift/actions/workflows/release.yml"><img src="https://github.com/helson-lin/sift/actions/workflows/release.yml/badge.svg" alt="Release"></a>
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Windows%20%7C%20Linux-blue" alt="Platforms: macOS, Windows, Linux">
  <a href="../LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License"></a>
</p>

<p align="center">
  <a href="../README.md">English</a> ·
  <strong>简体中文</strong> ·
  <a href="README.zh-TW.md">繁體中文</a> ·
  <a href="README.ja.md">日本語</a> ·
  <a href="README.ko.md">한국어</a> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.es.md">Español</a>
</p>

Sift 在原生的 [MyGo](https://github.com/egoist/mygo) 窗口中结合了 Go 文件系统引擎与 React 界面。全部扫描均在本地完成，清晰呈现空间占用，保守推荐可清理项，支持可选的后台目录自动整理，并在执行任何变更前提供完整预览。

<p align="center">
  <img src="assets/demo.gif" width="420" alt="Sift 演示">
</p>

## 下载与安装

针对 **macOS**、**Windows** 和 **Linux** 的预编译安装包会通过 [GitHub Releases](https://github.com/helson-lin/sift/releases) 自动发布：

| 平台 | 架构 | 安装包格式 |
|---|---|---|
| **macOS** | 通用包（`arm64` + `amd64`） | `sift-<version>.dmg` |
| **Windows** | `amd64`、`arm64` | `sift-setup-<version>-<arch>.exe`（NSIS 安装器）、`sift-<version>-windows-<arch>-portable.zip`（便携版） |
| **Linux** | `amd64`、`arm64` | `.deb`、`.rpm`、`.tar.gz`（内含 `install.sh`） |

> **Linux 运行说明：** `.deb` 与 `.rpm` 安装包会自动声明 GTK 与 WebKitGTK 依赖；若直接运行 `.tar.gz` 解压包，请确保系统已安装 GTK 3 与 WebKitGTK（`webkit2gtk-4.1`）。

## 功能特性

- **磁盘首屏与智能体检** — 首页展示已挂载磁盘容量卡片，提供一键「智能体检」（精选缓存 + 高频用户目录）、全主目录深度扫描（`~`）、快捷目录与最近访问记录。
- **目录概览与沉睡热力图** — 展示文件与目录数量、总占用体积、类型分布、直接子项占用统计，以及可交互的 6 个月 / 1 年沉睡热力图。
- **保守的清理建议** — 对安装包、陈旧文件、截图、临时文件、空目录与构建产物进行评分，明确区分 `safe`（可安全清理）与 `review`（待确认）。
- **重复文件检测** — 通过体积分组、采样哈希与完整 SHA-256 校验识别完全相同的文件，同时避免不必要的磁盘读取。
- **大文件发现** — 列出当前扫描范围内体积最大的未受保护文件。
- **分平台快速清理** — macOS 下提供精选用户/开发缓存体检（严格排除 Apple 关键系统路径）；Windows 下提供 C 盘快速清理。
- **仅移至废纸篓 / 回收站** — 所选项目先经后端核对预览，再通过系统原生废纸篓/回收站 API 移入，永不永久删除。
- **文件夹整理与撤销** — 支持按类型（`by_type`）、按年月（`by_date`）或混合策略（`hybrid`）预演整理；支持包含子目录、单文件排除、冲突安全重命名以及持久化撤销。
- **后台自动整理与系统托盘** — 支持按目录显式启用监听规则（`auto` 自动整理或 `notify` 仅通知），内置临时下载文件过滤、两阶段文件稳定性探测、菜单栏/系统托盘控制、桌面通知及独立的单条撤销历史。
- **响应式宽屏布局** — 从紧凑的 `400 px` 窗口平滑适配至宽屏双栏工作区，宽屏（`≥ 780 px`）下设置界面自动收敛为右侧滑出抽屉。
- **八种语言与主题** — 支持简/繁中文、英语、日语、韩语、德语、法语和西班牙语，支持跟随系统/浅色/深色主题及持久化白名单。

## 安全模型

Sift 直接面向真实的用户文件，因此安全性是架构本身的一部分，而非事后补加的确认弹窗。

1. **扫描严格只读。** 目录扫描、智能体检和缓存扫描绝不修改文件系统内容。
2. **自动选择保持保守。** 只有标记为 `safe` 的候选项会被自动勾选，`review` 项目始终需要用户显式确认。
3. **受保护路径集中过滤。** 系统目录、凭据目录、用户主目录根路径及用户白名单路径会被统一排除在推荐与变更之外。
4. **清理仅使用系统废纸篓。** 生产环境清理调用 `mygo.Shell.TrashItem`，绝不调用永久删除 API。
5. **保护规则双重校验。** 清理、手动整理与后台自动整理均在预览/规划阶段校验路径，并在真正执行变更前再次独立校验。
6. **整理完全可逆。** 手动整理批次与后台自动整理均避免覆盖同名文件、记录成功移动，并分别持久化撤销历史。
7. **不穿透符号链接。** 扫描与整理均不跟随符号链接，避免遍历循环及相关路径逃逸。

所有分析均在本地完成，本仓库不包含任何远程分析服务或账号系统。

## 工作流程

### 1. 选择并扫描

从首页磁盘卡片启动扫描或一键运行**智能体检**，也可将文件夹拖入窗口或通过顶栏菜单选择目标。Sift 会流式汇报扫描进度，同时收集文件元数据、目录体积、分类信息与重复文件证据。

### 2. 核对并清理

按条件筛选建议、查看大文件与重复分组、在 macOS 上按空格触发快速预览，并调整勾选范围。核对抽屉会展示经后端二次校验的清理预览（包含受白名单拦截的条目），确认后才会移入系统废纸篓/回收站。

### 3. 整理、后台监听与撤销

切换到**整理**模式，选择 `by_type`、`by_date` 或 `hybrid` 并预览目标目录树后再执行。针对下载目录等高频位置，可在**设置 → 后台自动整理**中添加监听规则，待新文件写入稳定后自动归档或发送提醒。

## 从源码构建的环境要求

- **操作系统：** macOS、Windows 或 Linux
- [`go.mod`](../go.mod) 中声明的 [Go](https://go.dev/) 版本
- [Bun](https://bun.sh/)
- [MyGo](https://github.com/egoist/mygo) 所需的平台原生依赖（macOS 需 Xcode Command Line Tools；Windows 需 WebView2 运行时；Linux 需 GTK 3 与 WebKitGTK 开发头文件；跨平台制作 Windows 安装包时需安装 NSIS `makensis`）

## 本地开发

安装依赖：

```bash
bun install
go mod download
```

启动带 Vite 热重载的原生应用：

```bash
bun run dev
```

前端开发服务器默认运行在 `http://localhost:5173`。如需仅启动前端服务：

```bash
bun run dev:web
```

在脱离 MyGo 原生壳独立运行前端时，原生方法与事件不可用。

### 常用命令

| 任务 | 命令 |
|---|---|
| 带 Vite HMR 启动原生应用 | `bun run dev` |
| 独立启动前端开发服务 | `bun run dev:web` |
| TypeScript 类型检查 | `bun run typecheck` |
| 前端生产构建 | `bun run build:web` |
| 重新生成 Go→TypeScript 绑定 | `GOFLAGS=-buildvcs=false bun run generate` |
| 后端测试 | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Go 编译检查 | `go build -buildvcs=false ./...` |
| 构建当前平台安装包 | `bun run build` |
| 构建 macOS 通用 `.dmg` | `bun run build:mac` |
| 构建 Windows `amd64` 安装包 | `bun run build:win` |
| 构建 Linux `amd64` 安装包 | `bun run build:linux` |

`mygo build` 的打包产物会输出至 `build/` 目录。

## CI/CD 与自动发布

- **持续集成（[`.github/workflows/ci.yml`](../.github/workflows/ci.yml)）**：在推送或向 `main` 提交 Pull Request 时自动运行。`verify` 作业会执行前端构建与类型检查、Go 单元测试、`src/mygo.ts` 绑定同步检查，以及 `darwin`、`windows`、`linux`（`amd64` 与 `arm64`）全目标交叉编译；随后 `build` 矩阵在 `macos-latest`（`darwin/universal`）、`windows-latest`（`windows/amd64,windows/arm64`）和 `ubuntu-latest`（`linux/amd64,linux/arm64`）上打包各平台产物并上传为工作流构件。
- **自动发布（[`.github/workflows/release.yml`](../.github/workflows/release.yml)）**：推送 `v*` 版本标签（例如 `git tag v0.2.0 && git push origin v0.2.0`）或手动触发 `workflow_dispatch` 时运行。自动打包带版本号的 macOS `.dmg`、Windows NSIS `.exe` 与便携 `.zip`、Linux `.deb` / `.rpm` / `.tar.gz`，生成 `SHA256SUMS.txt` 并发布到 GitHub Releases。

## 项目架构

```text
main.go / tray.go / thumb.go  MyGo 生命周期、原生桥接、托盘/通知与缩略图 API
window_windows.go / _other.go 跨平台无边框/标题栏窗口适配
internal/model                Go 与前端共享的请求/响应/事件契约
internal/config               持久化配置与受保护路径匹配器
internal/scanner              并发只读扫描、缓存体检、智能体检、磁盘卷枚举与哈希计算
internal/analyzer             清理评分、报告生成与智能体检编排
internal/cleaner              清理预览校验与注入式系统废纸篓适配器
internal/organizer            预演计划、执行整理、冲突重命名与持久化撤销
internal/watcher              解耦的后台目录监听引擎与文件稳定性探测
src/App.tsx                   根级工作流与状态编排
src/hooks                     扫描、清理、整理、监听与提示状态 hooks
src/components                首屏、工作区、清理/整理列表、底栏与设置视图组件
src/i18n                      严格文案契约与八种完整本地化翻译
src/index.css                 浅色/深色主题令牌、响应式布局与共享控件样式
src/mygo.ts                   自动生成的原生绑定文件（切勿手动修改）
```

### 自动生成绑定

切勿手动编辑 `src/mygo.ts`。每当修改了导出的 `Sift` 绑定方法、事件声明/类型或 `internal/model/types.go` 中的共享模型时，请重新生成：

```bash
GOFLAGS=-buildvcs=false bun run generate
```

请将重新生成的绑定文件与 Go 源码改动一并提交，并同时运行后端与前端校验。

## 配置与本地数据

Sift 将配置与撤销记录保存在 MyGo 的用户数据目录中（macOS 回退路径为 `~/Library/Application Support/Sift`）：

- `config.json` — 语言、主题、白名单、分析阈值与后台监听规则。
- `organize_history.json` — 用于撤销的近期手动整理批次记录（最多 20 条）。
- `auto_organize_history.json` — 用于单条撤销的近期后台自动整理记录（最多 100 条）。

自动生成的构建产物位于 `dist/`、`build/` 与 `.mygo/`，这些目录不属于源码。

## 验证检查

进行跨层改动后，建议完整运行：

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

如改动了原生接口，请先执行绑定重新生成。涉及 UI 改动时，还应在实际原生窗口下检查 `400 px` 最小宽度、宽屏断点（`780 px` / `900 px`）、浅色/深色主题与键盘导航表现。

## 参与贡献

在修改代码前请先阅读 [`AGENTS.md`](../AGENTS.md)，其中定义了本仓库的安全不变量、生成代码规范、本地化要求、主题约束以及验证矩阵。
