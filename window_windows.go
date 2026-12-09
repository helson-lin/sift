//go:build windows

package main

import "github.com/egoist/mygo"

func configurePlatformWindow(opts *mygo.WindowOptions) {
	opts.Frameless = true
	opts.Transparent = true
	opts.DisableShadow = true
	opts.BackgroundColor = ""
	opts.TitleBarStyle = ""
	opts.HideWindowButtons = false
	opts.URL = "/?win-css-rounded=1"
}
