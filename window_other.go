//go:build !windows

package main

import (
	"runtime"

	"github.com/egoist/mygo"
)

func configurePlatformWindow(opts *mygo.WindowOptions) {
	opts.TitleBarStyle = mygo.TitleBarHiddenInset
	opts.HideWindowButtons = runtime.GOOS != "darwin"
}
