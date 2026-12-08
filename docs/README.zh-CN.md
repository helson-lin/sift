<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Sift 应用图标">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  一款小巧原生的 macOS 工具，用于洞察、清理和整理文件夹，且永不永久删除用户文件。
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

Sift 在原生的 [MyGo](https://github.com/egoist/mygo) 窗口中结合了 Go 文件系统引擎与 React 界面。全部扫描均在本地完成，清晰呈现空间占用，保守推荐可清理项，并在执行任何变更前提供完整预览。

## 功能特性

- **目录概览** — 文件与目录数量、总占用体积、类型分布、直接子项占用统计，以及沉睡热力图。
- **保守的清理建议** — 对安装包、陈旧文件、截图、临时文件、空目录与构建产物进行评分，明确区分 `safe`（可清理）与 `review`（待确认）。
- **重复文件检测** — 通过体积分组、采样哈希与完整 SHA-256 校验识别完全相同的文件，同时避免不必要的磁盘读取。
- **大文件发现** — 列出所选目录中体积最大的未受保护文件。
- **macOS 缓存体检** — 扫描精选的用户缓存、日志以及开发构建/包管理缓存，同时严格排除 Apple 关键系统路径。
- **仅移至废纸篓** — 所选项目先经核对预览，再通过 macOS 废纸篓 API 移入，永不永久删除。
- **文件夹整理** — 支持按类型（`by_type`）、按年月（`by_date`）或混合策略（`hybrid`）预演整理；支持单文件排除、冲突安全重命名以及撤销。
- **原生便捷体验** — 拖放目录、原生目录选择器、在访达中显示、快速预览（Quick Look）、实时进度与随时取消。
- **个性化设置** — 跟随系统/浅色/深色主题、可调分析阈值、隐藏文件开关以及持久化白名单。
- **八种语言** — 英语、简体中文、繁体中文、日语、韩语、德语、法语和西班牙语，支持自动跟随系统语言。

## 安全模型

Sift 直接面向真实的用户文件，因此安全性是架构本身的一部分，而非事后补加的确认弹窗。

1. **扫描严格只读。** 目录扫描和内置缓存体检绝不修改文件系统内容。
2. **自动选择保持保守。** 只有标记为 `safe` 的候选项会被自动勾选，`review` 项目始终需要用户显式确认。
3. **受保护路径集中过滤。** 系统目录、凭据目录、用户主目录根路径及用户白名单路径会被统一排除在推荐与变更之外。
4. **清理仅使用废纸篓。** 生产环境清理调用 `mygo.Shell.TrashItem`，绝不调用永久删除 API。
5. **保护规则双重校验。** 清理与整理在预览阶段会校验路径，在真正执行变更前还会再次独立校验。
6. **整理完全可逆。** Sift 会先生成预演计划、避免覆盖同名文件、记录每次成功移动并持久化近期撤销历史。
7. **不穿透符号链接。** 扫描与整理均不跟随符号链接，避免遍历循环及相关路径逃逸。

所有分析均由本地应用独立完成，本仓库不包含任何远程分析服务或账号系统。

## 工作流程

### 1. 选择并扫描

将文件夹拖入窗口、使用原生选择器选取、点击“下载”“桌面”等快捷入口，或启动精选的 macOS 缓存体检。Sift 会流式汇报扫描进度，同时收集文件元数据、目录体积、分类信息与重复文件证据。

### 2. 核对并清理

按条件筛选建议、查看大文件与重复分组、按需用空格触发快速预览，并勾选需要处理的路径。核对抽屉会展示经后端二次校验的清理预览（包含受白名单拦截的条目），确认后才会移至废纸篓。

### 3. 整理并支持撤销

切换到“整理”模式，选择 `by_type`、`by_date` 或 `hybrid`，预览即将生成的目标目录树。取消勾选希望留在原地的文件后应用计划；如效果不理想，可随时使用持久化的撤销操作还原。

## 环境要求

- macOS
- [`go.mod`](../go.mod) 中声明的 [Go](https://go.dev/) 版本
- [Bun](https://bun.sh/)
- MyGo 所需的原生 macOS 开发依赖

Sift 专注于 macOS 平台。尽管仓库中包含 MyGo 生成的 iOS 和 Android 开发脚本，但访达、快速预览、废纸篓、缓存发现与路径规则均为 macOS 专属，移动端并非支持的产品目标。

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
| 原生应用打包构建 | `bun run build` |

`bun run build` 会调用 `mygo build`，构建产物输出至 `build/` 目录。具体打包细节取决于已安装的 MyGo CLI 与目标平台。

## 项目架构

```text
main.go / thumb.go          MyGo 生命周期、原生桥接、事件、弹窗与缩略图 API
internal/model              Go 与前端共享的请求/响应/事件契约
internal/config             持久化配置与受保护路径匹配器
internal/scanner            并发只读扫描、缓存扫描、哈希计算与分类
internal/analyzer           清理评分与扫描报告生成
internal/cleaner            清理预览校验与注入式 macOS 废纸篓适配器
internal/organizer          预演计划、执行整理、冲突重命名与持久化撤销
src/App.tsx                 前端工作流与状态编排
src/components              扫描、清理、整理、底栏与设置视图组件
src/i18n                    严格文案契约与八种完整本地化翻译
src/index.css               浅色/深色主题令牌与共享控件样式
src/mygo.ts                 自动生成的原生绑定文件
```

主扫描数据流如下：

```text
React UI → 自动生成的 MyGo 绑定 → Sift 服务 → scanner → analyzer → ScanReport
```

清理与整理均采用“预览/计划”与“执行”分离的两段式接口，确保执行阶段能够重新校验当前文件系统与保护规则状态。

### 自动生成绑定

切勿手动编辑 `src/mygo.ts`。每当修改了导出的 `Sift` 绑定方法、事件声明/类型或 `internal/model/types.go` 中的共享模型时，请重新生成：

```bash
GOFLAGS=-buildvcs=false bun run generate
```

请将重新生成的绑定文件与 Go 源码改动一并提交，并同时运行后端与前端校验。

## 配置与本地数据

Sift 将数据保存在 MyGo 的用户数据目录中，回退路径为：

```text
~/Library/Application Support/Sift
```

该目录包含：

- `config.json` — 语言、主题、白名单及分析规则配置。
- `organize_history.json` — 用于撤销功能的近期成功整理批次记录。

自动生成的构建产物位于 `dist/`、`build/` 与 `.mygo/`，这些目录不属于源码。

## 验证检查

进行跨层改动后，建议完整运行：

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

如改动了原生接口，请先执行绑定重新生成。涉及 UI 改动时，还应在实际原生窗口的 400 px 最小宽度下，结合浅色/深色主题与键盘导航进行验证。

当前仓库暂未配置前端测试运行器。后端自动化测试包含覆盖常规扫描/分析、路径保护、重复文件、模拟废纸篓、整理与撤销的集成测试；原生窗口集成、缓存目标、事件流、任务取消、缩略图以及视觉表现仍需针对性验证。

## 参与贡献

在修改代码前请先阅读 [`AGENTS.md`](../AGENTS.md)，其中定义了本仓库的安全不变量、生成代码规范、本地化要求、主题约束以及按改动类型划分的验证矩阵。
