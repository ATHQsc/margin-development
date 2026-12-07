@echo off
setlocal
pushd "%~dp0" || exit /b 1
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\build-windows.ps1" %*
set "result=%errorlevel%"
popd
if not defined MARGIN_BUILDER_NO_PAUSE pause
exit /b %result%
