@echo off
rem Abre UN archivo del kit. Arrastralo encima de este .bat. Pide la contrasena y lo deja en C:\kit_abierto\
rem (para dejarlo en otro lado: set KIT_ABIERTO=X:\carpeta  antes de llamarlo)
chcp 65001 >nul
if "%~1"=="" (echo Arrastra un archivo .age del kit encima de este ABRIR.bat & pause & exit /b 1)
if "%KIT_ABIERTO%"=="" set "KIT_ABIERTO=C:\kit_abierto"
set "SAL=%KIT_ABIERTO%\%~n1"
set "CAR=%KIT_ABIERTO%\%~n1_carpeta"
if not exist "%KIT_ABIERTO%" mkdir "%KIT_ABIERTO%"
echo Abriendo %~nx1 ...
"%~dp0age.exe" --decrypt -i "%~dp0..\1_esencial\enenos_respaldo_llave.age" -o "%SAL%" "%~1" || (echo No se pudo abrir. La contrasena esta bien? & pause & exit /b 1)
echo %~n1| findstr /i /e ".tar.gz" >nul || goto fin
if not exist "%CAR%" mkdir "%CAR%"
"%SystemRoot%\System32\tar.exe" -xzf "%SAL%" -C "%CAR%" || (echo Se abrio, pero hubo problemas al descomprimir: "%SAL%" & pause & exit /b 1)
del "%SAL%"
set "SAL=%CAR%"
:fin
echo.
echo Listo: %SAL%
echo OJO: ahi quedo SIN cifrar. Borralo cuando termines.
pause
