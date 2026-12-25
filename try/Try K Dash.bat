@echo off
rem Double-click me. Starts K Dash with a pretend robot and opens it in the browser.
cd /d "%~dp0"
call java.bat || exit /b 1
echo Getting K Dash ready
if exist build\dash rmdir /s /q build\dash
mkdir build\dash
"%J%\javac.exe" --release 11 -nowarn -Xlint:none -encoding UTF-8 -sourcepath ..\dash\core\src;..\dash\sim\src;dash\src -d build\dash dash\src\org\ksuite\tryit\TryDash.java
if errorlevel 1 (pause & exit /b 1)
"%J%\java.exe" -cp build\dash org.ksuite.tryit.TryDash ..\dash\ui\dist %*
