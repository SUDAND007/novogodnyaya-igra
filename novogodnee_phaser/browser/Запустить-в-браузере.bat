@echo off
cd /d "%~dp0"
title Novogodnyaya istoriya - Browser
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve-browser.ps1"
