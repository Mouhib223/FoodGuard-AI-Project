@echo off
setlocal
cd /d "%~dp0"
set "PYTHONUTF8=1"
set "PYTHONDONTWRITEBYTECODE=1"
if exist ".venv\Scripts\python.exe" goto check
py -3.12 -V >nul 2>&1
if errorlevel 1 goto no_python
echo Creation de l'environnement local...
py -3.12 -m venv ".venv"
if errorlevel 1 goto failed
:check
".venv\Scripts\python.exe" -c "from importlib.metadata import version; import pathlib; assert all(version(k)==v for k,v in (s.split('==') for s in pathlib.Path('requirements.txt').read_text().splitlines() if s.strip()))" >nul 2>&1
if not errorlevel 1 goto start_app
echo Installation des dependances de FoodGuard...
".venv\Scripts\python.exe" -m pip install --only-binary=:all: -r requirements.txt
if errorlevel 1 goto failed
:start_app
echo Le serveur local restera actif dans cette fenetre.
echo Pour l'arreter utilisez Ctrl+C ou Arreter_FoodGuard.cmd
".venv\Scripts\python.exe" run.py
if errorlevel 1 goto failed
exit /b 0
:no_python
echo Installez Python 3.12 avec le lanceur py puis relancez ce fichier.
:failed
echo Demarrage impossible. Consultez le README.md et les messages ci-dessus.
pause
exit /b 1
