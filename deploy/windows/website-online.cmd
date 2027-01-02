@echo off
rem Puts the Arena Wear website online from this Windows server, on your own
rem domain. Double-click it: the first time it asks for the domain. Run it
rem again to update the website.
rem
rem   website-online.cmd                 set it up, or update it
rem   website-online.cmd arenawear.com   the same, on this domain from now on
rem   website-online.cmd remove          take it off this server
rem
rem What it does, and what it needs first: website-online.ps1, and "On a
rem Windows server of your own" in DEPLOY.md.
setlocal EnableExtensions
title Arena Wear website (online)

rem It sets up Windows itself, so it runs as an administrator.
fltmc > nul 2>&1 && goto admin
echo Windows now asks for permission to run this as an administrator: choose Yes.
powershell -NoProfile -Command "Start-Process cmd.exe -ArgumentList '/c \"\"%~f0\" %~1\"' -Verb RunAs"
exit /b

:admin
cd /d "%~dp0..\.."
rem In one piece: updating may replace this very file while it runs.
(
  echo Getting the newest version of the website...
  git -c safe.directory=* pull && powershell -NoProfile -ExecutionPolicy Bypass -File "deploy\windows\website-online.ps1" %~1
  echo.
  pause
  exit /b
)
