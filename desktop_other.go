//go:build !windows

package main

import (
	"errors"
	"log"
)

func showWindow(string) error {
	return errors.New("请使用 -serve 并在本机浏览器中打开工作台")
}
func reportError(s string) { log.Print(s) }

func checkDesktop(*pilotReport) {}
func reportCheck(r pilotReport) { log.Print(r.message()) }
