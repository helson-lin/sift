<p align="center">
  <img src="../resources/icon.png" width="128" height="128" alt="Sift 앱 아이콘">
</p>

<h1 align="center">Sift</h1>

<p align="center">
  macOS, Windows, Linux를 지원하는 작고 네이티브한 폴더 분석·정리·정돈 유틸리티입니다. 사용자 파일을 영구 삭제하지 않고 안전하게 관리합니다.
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
  <strong>한국어</strong> ·
  <a href="README.de.md">Deutsch</a> ·
  <a href="README.fr.md">Français</a> ·
  <a href="README.es.md">Español</a>
</p>

Sift는 네이티브 [MyGo](https://github.com/egoist/mygo) 창 안에서 Go 파일시스템 엔진과 React 인터페이스를 결합합니다. 모든 스캔을 로컬에서 수행하여 공간 점유 현황을 설명하고, 보수적인 정리 대상을 추천하며, 백그라운드 자동 정리 및 모든 변경 작업의 사전 미리보기를 제공합니다.

<p align="center">
  <img src="assets/demo.gif" width="420" alt="Sift 데모">
</p>

## 다운로드 및 설치

**macOS**, **Windows**, **Linux**용 사전 빌드 패키지는 [GitHub Releases](https://github.com/helson-lin/sift/releases)에서 자동으로 배포됩니다.

| 플랫폼 | 아키텍처 | 패키지 형식 |
|---|---|---|
| **macOS** | Universal (`arm64` + `amd64`) | `sift-<version>.dmg` |
| **Windows** | `amd64`, `arm64` | `sift-setup-<version>-<arch>.exe` (NSIS 설치 관리자), `sift-<version>-windows-<arch>-portable.zip` (포터블) |
| **Linux** | `amd64`, `arm64` | `.deb`, `.rpm`, `.tar.gz` (`install.sh` 포함) |

> **Linux 런타임 안내:** `.deb` 및 `.rpm` 패키지는 GTK 및 WebKitGTK 의존성을 자동으로 선언합니다. `.tar.gz` 압축 파일을 직접 실행하는 경우 시스템에 GTK 3 및 WebKitGTK(`webkit2gtk-4.1`)가 설치되어 있어야 합니다.

## 주요 기능

- **디스크 우선 홈 및 스마트 점검** — 마운트된 볼륨 용량 카드, 원클릭 스마트 점검(엄선된 캐시 + 주요 사용자 폴더), 홈 디렉터리 전체 스캔(`~`), 빠른 폴더 및 최근 기록을 제공합니다.
- **폴더 개요 및 휴면 히트맵** — 파일/폴더 수, 전체 크기, 유형별 분포, 하위 항목 용량, 6개월/1년 단위 인터랙티브 휴면 히트맵을 제공합니다.
- **보수적인 정리 추천** — 설치 파일, 오래된 파일, 스크린샷, 임시 파일, 빈 폴더, 빌드 산출물을 `safe`와 `review` 등급으로 분류합니다.
- **중복 파일 탐지** — 크기 그룹화, 샘플 해싱, 전체 SHA-256 검증을 통해 불필요한 디스크 읽기를 줄이면서 동일한 파일을 정확히 찾아냅니다.
- **대용량 파일 탐색** — 선택한 범위에서 보호되지 않은 가장 큰 파일들을 표시합니다.
- **플랫폼별 빠른 정리** — macOS에서는 Apple 핵심 경로를 제외한 사용자/개발자 캐시 스캔을, Windows에서는 C 드라이브 빠른 정리를 지원합니다.
- **휴지통 전용 정리** — 선택한 항목은 백엔드 검증 미리보기를 거친 뒤 OS 기본 휴지통 API로만 이동하며 절대 영구 삭제하지 않습니다.
- **폴더 정리 및 실행 취소** — 유형별(`by_type`), 날짜별(`by_date`), 혼합(`hybrid`) 전략 미리보기, 하위 폴더 포함 옵션, 개별 파일 제외, 충돌 방지 이름 변경 및 영구적인 실행 취소를 지원합니다.
- **백그라운드 자동 정리 및 트레이** — 폴더별 선택적 감시 규칙(`auto`/`notify` 모드), 임시 다운로드 필터링, 파일 쓰기 안정성 검사, 메뉴 막대/시스템 트레이 제어, 데스크톱 알림, 개별 항목 실행 취소 기록을 제공합니다.
- **반응형 와이드스크린 UI** — `400 px` 최소 창부터 `≥ 780 px` 우측 도킹 설정 서랍 및 2열 와이드 작업 공간까지 자연스럽게 확장됩니다.
- **8개 언어 및 테마** — 영어, 중국어(간체/번체), 일본어, 한국어, 독일어, 프랑스어, 스페인어와 시스템/라이트/다크 테마, 영구 화이트리스트를 지원합니다.

## 안전 모델

Sift는 실제 사용자 파일을 다루므로, 안전성은 마지막 확인 창이 아니라 아키텍처 자체에 내장되어 있습니다.

1. **스캔은 엄격히 읽기 전용입니다.** 폴더 스캔, 스마트 점검, 캐시 스캔은 파일시스템을 수정하지 않습니다.
2. **자동 선택은 보수적입니다.** `safe`로 분류된 항목만 자동 선택되며 `review` 항목은 항상 사용자의 명시적 선택이 필요합니다.
3. **보호 경로를 중앙에서 필터링합니다.** 시스템 경로, 자격 증명 디렉터리, 사용자 홈 루트, 화이트리스트 경로는 추천과 변경 작업에서 제외됩니다.
4. **OS 휴지통만 사용합니다.** 프로덕션 정리는 `mygo.Shell.TrashItem`을 호출하며 영구 삭제 API를 사용하지 않습니다.
5. **보호 규칙을 이중 검증합니다.** 정리, 수동 정리, 백그라운드 자동 정리 모두 미리보기와 실제 실행 직전에 보호 상태를 다시 검증합니다.
6. **정리는 되돌릴 수 있습니다.** 수동 배치와 백그라운드 자동 정리는 덮어쓰기를 방지하고 성공한 이동 내역을 별도 히스토리에 저장합니다.
7. **심볼릭 링크를 따라가지 않습니다.** 스캔과 정리 모두 심볼릭 링크 순환 및 경로 이탈을 방지합니다.

모든 분석은 로컬에서만 수행되며 원격 분석 서버나 계정 시스템이 없습니다.

## 동작 방식

### 1. 선택 및 스캔

홈의 디스크 카드나 **스마트 점검**으로 시작하거나 폴더를 창에 드롭 또는 헤더 메뉴에서 선택하세요. 파일 메타데이터, 폴더 크기, 분류 및 중복 근거를 스트리밍으로 수집합니다.

### 2. 검토 및 정리

추천 항목을 필터링하고 대용량 파일과 중복 그룹을 확인한 뒤(macOS에서는 `Space`로 Quick Look 가능) 대상을 고르세요. 검토 서랍에는 보호로 차단된 항목을 포함한 백엔드 검증 미리보기가 표시됩니다.

### 3. 정리, 백그라운드 감시 및 실행 취소

**정리** 탭에서 `by_type`, `by_date`, `hybrid` 중 하나를 선택해 대상 트리를 미리 보고 적용합니다. 다운로드 같은 폴더에는 **설정 → 백그라운드 자동 정리**에서 규칙을 추가해 새로 들어오는 파일이 안정화된 뒤 자동 정리되도록 할 수 있습니다.

## 소스에서 빌드하기 위한 요구사항

- **OS:** macOS, Windows 또는 Linux
- [`go.mod`](../go.mod)에 선언된 [Go](https://go.dev/) 버전
- [Bun](https://bun.sh/)
- [MyGo](https://github.com/egoist/mygo) 플랫폼별 네이티브 요구사항 (macOS: Xcode Command Line Tools, Windows: WebView2 런타임, Linux: GTK 3 및 WebKitGTK 개발 헤더, Windows 외 환경에서 Windows 설치 파일 빌드 시 NSIS `makensis`)

## 개발

의존성 설치:

```bash
bun install
go mod download
```

Vite 핫 리로드와 함께 네이티브 앱 실행:

```bash
bun run dev
```

프론트엔드 개발 서버는 `http://localhost:5173`에서 실행됩니다. 프론트엔드만 실행하려면:

```bash
bun run dev:web
```

MyGo 네이티브 셸 없이 프론트엔드만 실행하면 네이티브 메서드와 이벤트를 사용할 수 없습니다.

### 주요 명령어

| 작업 | 명령어 |
|---|---|
| Vite HMR 네이티브 앱 실행 | `bun run dev` |
| 단독 프론트엔드 실행 | `bun run dev:web` |
| TypeScript 타입 검사 | `bun run typecheck` |
| 프론트엔드 프로덕션 빌드 | `bun run build:web` |
| Go→TypeScript 바인딩 재생성 | `GOFLAGS=-buildvcs=false bun run generate` |
| 백엔드 테스트 | `CGO_ENABLED=0 go test -buildvcs=false ./...` |
| Go 컴파일 확인 | `go build -buildvcs=false ./...` |
| 현재 플랫폼 빌드 | `bun run build` |
| macOS Universal `.dmg` 빌드 | `bun run build:mac` |
| Windows `amd64` 패키지 빌드 | `bun run build:win` |
| Linux `amd64` 패키지 빌드 | `bun run build:linux` |

`mygo build` 결과물은 `build/` 디렉터리에 생성됩니다.

## CI/CD 및 릴리스

- **CI ([`.github/workflows/ci.yml`](../.github/workflows/ci.yml))**: `main` 브랜치 푸시 및 PR 시 자동 실행됩니다. `verify` 작업에서 프론트엔드 빌드, Go 테스트, `src/mygo.ts` 바인딩 동기화 검사, `darwin`/`windows`/`linux`(`amd64`, `arm64`) 크로스 컴파일을 검증하고, `build` 매트릭스가 `macos-latest`(`darwin/universal`), `windows-latest`(`windows/amd64,windows/arm64`), `ubuntu-latest`(`linux/amd64,linux/arm64`)에서 네이티브 패키지를 빌드해 업로드합니다.
- **자동 릴리스 ([`.github/workflows/release.yml`](../.github/workflows/release.yml))**: `v*` 태그 푸시(예: `git tag v0.2.0 && git push origin v0.2.0`) 또는 `workflow_dispatch` 시 실행됩니다. 버전이 지정된 macOS `.dmg`, Windows NSIS `.exe` + 포터블 `.zip`, Linux `.deb`/`.rpm`/`.tar.gz`와 `SHA256SUMS.txt`를 생성해 GitHub Releases에 게시합니다.

## 아키텍처

```text
main.go / tray.go / thumb.go  MyGo 수명 주기, 네이티브 브리지, 트레이/알림, 썸네일 API
window_windows.go / _other.go OS별 프레임리스/제목 표시줄 창 설정
internal/model                Go↔프론트엔드 공유 요청/응답/이벤트 계약
internal/config               영구 설정 및 보호 경로 매처
internal/scanner              병렬 읽기 전용 스캔, 캐시, 스마트 점검, 볼륨 목록, 해싱
internal/analyzer             정리 점수 산정, 리포트 생성, 스마트 점검 오케스트레이터
internal/cleaner              미리보기 검증 및 OS 휴지통 어댑터
internal/organizer            드라이런 계획, 적용, 충돌 안전 이름 변경, 영구 실행 취소
internal/watcher              UI 독립적인 백그라운드 폴더 감시 엔진 및 안정성 검사
src/App.tsx                   루트 워크플로 및 상태 오케스트레이션
src/hooks                     스캔, 정리, 정돈, 감시, 토스트 훅
src/components                온보딩, 작업 공간, 정리/정돈 목록, 푸터, 설정 UI
src/i18n                      엄격한 메시지 계약 및 8개 언어 번역
src/index.css                 라이트/다크 토큰, 반응형 레이아웃, 공용 컨트롤 스타일
src/mygo.ts                   자동 생성된 네이티브 바인딩 (직접 수정 금지)
```

### 자동 생성 바인딩

`src/mygo.ts`를 수동으로 편집하지 마세요. 노출된 `Sift` 메서드, 이벤트 선언 또는 `internal/model/types.go`의 공유 모델을 변경한 경우 반드시 재생성하세요.

```bash
GOFLAGS=-buildvcs=false bun run generate
```

재생성된 바인딩을 Go 소스 변경과 함께 커밋하고 백엔드·프론트엔드 검사를 모두 실행하세요.

## 설정 및 로컬 데이터

Sift는 MyGo 사용자 데이터 디렉터리(macOS 폴백: `~/Library/Application Support/Sift`)에 데이터를 저장합니다.

- `config.json` — 언어, 테마, 화이트리스트, 분석 임계값, 감시 규칙.
- `organize_history.json` — 최근 수동 정리 배치 기록(최대 20개)으로 실행 취소에 사용.
- `auto_organize_history.json` — 최근 백그라운드 자동 정리 이동 기록(최대 100개)으로 개별 실행 취소에 사용.

`dist/`, `build/`, `.mygo/`는 생성된 빌드 산출물이며 소스 파일이 아닙니다.

## 검증

레이어 간 변경 후 전체 검증을 실행하세요:

```bash
bun run build:web
CGO_ENABLED=0 go test -buildvcs=false ./...
go build -buildvcs=false ./...
```

네이티브 인터페이스가 변경되었다면 바인딩 재생성을 먼저 실행하세요. UI 변경 사항은 실제 네이티브 창에서 `400 px` 최소 너비, 와이드 중단점(`780 px` / `900 px`), 라이트/다크 테마 및 키보드 탐색으로 함께 확인해야 합니다.

## 기여하기

변경하기 전에 [`AGENTS.md`](../AGENTS.md)를 읽어주세요. 저장소의 안전 불변성, 생성 코드 규칙, 현지화 요구사항, 테마 제약 및 검증 기준이 정의되어 있습니다.
