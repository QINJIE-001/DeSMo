@echo off
setlocal
set "PYTHON_EXE=%USERPROFILE%\AppData\Local\Programs\Python\Python314\python.exe"
if exist "%PYTHON_EXE%" goto run
where python.exe >nul 2>&1
if errorlevel 1 goto no_python
set "PYTHON_EXE=python.exe"

:run
"%PYTHON_EXE%" "%~dp0preview.py" --open %*
set "PREVIEW_EXIT=%ERRORLEVEL%"
if not "%PREVIEW_EXIT%"=="0" pause
exit /b %PREVIEW_EXIT%

:no_python
echo Python was not found. Install Python 3.9 or newer, then reopen preview.cmd.
pause
exit /b 1
