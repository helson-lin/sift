package scanner

import (
	"path/filepath"
	"strings"
)

// macOS bundle extensions treated as atomic units (not descended into for junk/organize).
var macBundleExts = map[string]bool{
	".app":           true,
	".framework":     true,
	".bundle":        true,
	".plugin":        true,
	".kext":          true,
	".xcodeproj":     true,
	".xcworkspace":   true,
	".playground":    true,
	".pkg":           true,
	".mpkg":          true,
	".photoslibrary": true,
	".musiclibrary":  true,
	".tvlibrary":     true,
	".fcpbundle":     true,
	".logicx":        true,
	".key":           true,
	".pages":         true,
	".numbers":       true,
	".rtfd":          true,
	".sketch":        true,
}

// Heavy build / dependency / cache folder names collapsed into single cleanable units.
var buildArtifactDirNames = map[string]bool{
	"node_modules":  true,
	".next":         true,
	".nuxt":         true,
	".svelte-kit":   true,
	".turbo":        true,
	".parcel-cache": true,
	".vite":         true,
	"__pycache__":   true,
	".pytest_cache": true,
	".mypy_cache":   true,
	".ruff_cache":   true,
	".venv":         true,
	"venv":          true,
	"DerivedData":   true,
	".gradle":       true,
	"Pods":          true,
	".dart_tool":    true,
	"bower_components": true,
}

// Contextual build output folders that are only flagged if a project marker exists beside them.
var contextualBuildDirs = map[string]bool{
	"target": true,
	"dist":   true,
	"build":  true,
	"out":    true,
	".cache": true,
}

// Project marker files indicating a sibling directory like dist/target/build is a build output.
var projectMarkerFiles = []string{
	"package.json",
	"Cargo.toml",
	"go.mod",
	"pom.xml",
	"build.gradle",
	"build.gradle.kts",
	"pyproject.toml",
	"setup.py",
	"CMakeLists.txt",
	"Makefile",
	"tsconfig.json",
	"pubspec.yaml",
}

// IsMacBundle returns true if a directory name represents an atomic macOS package/bundle.
func IsMacBundle(name string) bool {
	ext := strings.ToLower(filepath.Ext(name))
	return macBundleExts[ext]
}

// IsBuildArtifactDir reports whether a directory is a heavy dependency/build cache directory.
func IsBuildArtifactDir(name string, parentDir string, hasProjectMarker bool) bool {
	if buildArtifactDirNames[name] {
		return true
	}
	if contextualBuildDirs[name] && hasProjectMarker {
		return true
	}
	return false
}

// HasProjectMarker checks if entries in a directory contain a known project manifest.
func HasProjectMarker(names map[string]bool) bool {
	for _, m := range projectMarkerFiles {
		if names[m] {
			return true
		}
	}
	return false
}

// TypeGroupInfo defines a display label and folder name for each file type group.
type TypeGroupInfo struct {
	Key        string
	Label      string
	FolderName string
}

var typeGroups = map[string]TypeGroupInfo{
	"images":     {Key: "images", Label: "图片与设计", FolderName: "图片与截图"},
	"videos":     {Key: "videos", Label: "视频与录屏", FolderName: "视频与音频"},
	"audio":      {Key: "audio", Label: "音频文件", FolderName: "视频与音频"},
	"documents":  {Key: "documents", Label: "文档与表格", FolderName: "文档资料"},
	"archives":   {Key: "archives", Label: "压缩包", FolderName: "压缩归档"},
	"installers": {Key: "installers", Label: "安装包与镜像", FolderName: "安装包"},
	"code":       {Key: "code", Label: "代码与配置", FolderName: "代码与数据"},
	"apps":       {Key: "apps", Label: "应用与工程包", FolderName: "应用程序与包"},
	"other":      {Key: "other", Label: "其他文件", FolderName: "其他文件"},
}

var extToGroup = map[string]string{
	// Images
	".png": "images", ".jpg": "images", ".jpeg": "images", ".gif": "images",
	".webp": "images", ".svg": "images", ".heic": "images", ".heif": "images",
	".bmp": "images", ".tiff": "images", ".tif": "images", ".ico": "images",
	".psd": "images", ".ai": "images", ".fig": "images", ".raw": "images", ".avif": "images",
	// Videos
	".mp4": "videos", ".mov": "videos", ".mkv": "videos", ".avi": "videos",
	".webm": "videos", ".flv": "videos", ".wmv": "videos", ".m4v": "videos", ".mpeg": "videos",
	// Audio
	".mp3": "audio", ".wav": "audio", ".flac": "audio", ".aac": "audio",
	".m4a": "audio", ".ogg": "audio", ".wma": "audio", ".aiff": "audio",
	// Documents
	".pdf": "documents", ".doc": "documents", ".docx": "documents",
	".xls": "documents", ".xlsx": "documents", ".ppt": "documents", ".pptx": "documents",
	".txt": "documents", ".md": "documents", ".markdown": "documents", ".rtf": "documents",
	".csv": "documents", ".pages": "documents", ".numbers": "documents", ".key": "documents",
	".epub": "documents", ".mobi": "documents",
	// Archives
	".zip": "archives", ".tar": "archives", ".gz": "archives", ".tgz": "archives",
	".bz2": "archives", ".xz": "archives", ".rar": "archives", ".7z": "archives", ".zst": "archives",
	// Installers
	".dmg": "installers", ".pkg": "installers", ".mpkg": "installers",
	".iso": "installers", ".xip": "installers", ".ipa": "installers", ".apk": "installers",
	".msi": "installers", ".msix": "installers", ".appx": "installers",
	// Code & Data
	".go": "code", ".ts": "code", ".tsx": "code", ".js": "code", ".jsx": "code",
	".py": "code", ".rs": "code", ".java": "code", ".kt": "code", ".swift": "code",
	".c": "code", ".cpp": "code", ".h": "code", ".hpp": "code", ".cs": "code",
	".rb": "code", ".php": "code", ".sh": "code", ".zsh": "code", ".bash": "code",
	".json": "code", ".yaml": "code", ".yml": "code", ".toml": "code", ".xml": "code",
	".sql": "code", ".sqlite": "code", ".db": "code", ".html": "code", ".css": "code", ".scss": "code",
	".ipynb": "code", ".env": "code",
	// Apps / Bundles
	".app": "apps", ".xcodeproj": "apps", ".xcworkspace": "apps", ".framework": "apps",
}

// ClassifyTypeGroup maps an extension (or bundle flag) to a type group key.
func ClassifyTypeGroup(name string, isBundle bool) TypeGroupInfo {
	ext := strings.ToLower(filepath.Ext(name))
	if key, ok := extToGroup[ext]; ok {
		return typeGroups[key]
	}
	if isBundle {
		return typeGroups["apps"]
	}
	return typeGroups["other"]
}

// LocalizedFolderName returns the organized target folder name for a type group key and language.
func LocalizedFolderName(key, lang string) string {
	switch strings.ToLower(strings.ReplaceAll(strings.TrimSpace(lang), "_", "-")) {
	case "zh", "zh-cn", "zh-hans":
		switch key {
		case "images":
			return "图片与截图"
		case "videos", "audio":
			return "视频与音频"
		case "documents":
			return "文档资料"
		case "archives":
			return "压缩归档"
		case "installers":
			return "安装包"
		case "code":
			return "代码与数据"
		case "apps":
			return "应用程序与包"
		case "folders":
			return "子文件夹归档"
		default:
			return "其他文件"
		}
	case "zh-tw", "zh-hk", "zh-mo", "zh-hant":
		switch key {
		case "images":
			return "圖片與截圖"
		case "videos", "audio":
			return "影片與音訊"
		case "documents":
			return "文件資料"
		case "archives":
			return "壓縮封存"
		case "installers":
			return "安裝程式"
		case "code":
			return "程式碼與資料"
		case "apps":
			return "應用程式與套件"
		case "folders":
			return "子資料夾歸檔"
		default:
			return "其他檔案"
		}
	case "ja", "ja-jp":
		switch key {
		case "images":
			return "画像"
		case "videos", "audio":
			return "動画・音声"
		case "documents":
			return "書類"
		case "archives":
			return "アーカイブ"
		case "installers":
			return "インストーラ"
		case "code":
			return "コード・データ"
		case "apps":
			return "アプリ"
		case "folders":
			return "フォルダ"
		default:
			return "その他"
		}
	case "ko", "ko-kr":
		switch key {
		case "images":
			return "이미지"
		case "videos", "audio":
			return "동영상 및 오디오"
		case "documents":
			return "문서"
		case "archives":
			return "압축 파일"
		case "installers":
			return "설치 파일"
		case "code":
			return "코드 및 데이터"
		case "apps":
			return "응용 프로그램"
		case "folders":
			return "폴더"
		default:
			return "기타"
		}
	case "de", "de-de", "de-at", "de-ch":
		switch key {
		case "images":
			return "Bilder"
		case "videos", "audio":
			return "Medien"
		case "documents":
			return "Dokumente"
		case "archives":
			return "Archive"
		case "installers":
			return "Installer"
		case "code":
			return "Code & Daten"
		case "apps":
			return "Apps & Pakete"
		case "folders":
			return "Ordner"
		default:
			return "Sonstiges"
		}
	case "fr", "fr-fr", "fr-ca":
		switch key {
		case "images":
			return "Images"
		case "videos", "audio":
			return "Médias"
		case "documents":
			return "Documents"
		case "archives":
			return "Archives"
		case "installers":
			return "Installeurs"
		case "code":
			return "Code & Données"
		case "apps":
			return "Applications"
		case "folders":
			return "Dossiers"
		default:
			return "Autres"
		}
	case "es", "es-es", "es-mx":
		switch key {
		case "images":
			return "Imágenes"
		case "videos", "audio":
			return "Multimedia"
		case "documents":
			return "Documentos"
		case "archives":
			return "Comprimidos"
		case "installers":
			return "Instaladores"
		case "code":
			return "Código y Datos"
		case "apps":
			return "Aplicaciones"
		case "folders":
			return "Carpetas"
		default:
			return "Otros"
		}
	default:
		switch key {
		case "images":
			return "Images"
		case "videos", "audio":
			return "Media"
		case "documents":
			return "Documents"
		case "archives":
			return "Archives"
		case "installers":
			return "Installers"
		case "code":
			return "Code & Data"
		case "apps":
			return "Apps & Bundles"
		case "folders":
			return "Folders"
		default:
			return "Other"
		}
	}
}

// AllKnownCategoryFolders returns destination folder names across all supported languages
// so re-organizing after a language switch never re-nests existing organized folders.
func AllKnownCategoryFolders() map[string]bool {
	keys := []string{"images", "videos", "documents", "archives", "installers", "code", "apps", "folders", "other"}
	langs := []string{"en", "zh-CN", "zh-TW", "ja", "ko", "de", "fr", "es"}
	out := make(map[string]bool, len(keys)*len(langs))
	for _, l := range langs {
		for _, k := range keys {
			out[LocalizedFolderName(k, l)] = true
		}
	}
	return out
}

// TypeGroupLabel returns the display label for a type group key.
func TypeGroupLabel(key string) string {
	if info, ok := typeGroups[key]; ok {
		return info.Label
	}
	return "其他文件"
}
