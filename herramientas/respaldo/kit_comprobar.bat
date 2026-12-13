@echo off
rem Despues de copiar el kit a otro lado: dice si llego entero. No pide contrasena. Necesita Python.
chcp 65001 >nul
python -X utf8 "%~dp0comprobar_kit.py"
pause
