Option Explicit
' Lanza actualizar-carburantes.ps1 sin abrir ninguna ventana (OD-53).
' Lo ejecuta la tarea programada «OpenData carburantes» (instalar-tarea-carburantes.ps1).
' Devuelve el código de salida del script, que el Programador de tareas guarda como
' «Último resultado»: 0 si todo ha ido bien, 1 si ha fallado.

Dim fileSystem, shell, scriptPath, command
Set fileSystem = CreateObject("Scripting.FileSystemObject")
Set shell = CreateObject("WScript.Shell")

scriptPath = fileSystem.BuildPath(fileSystem.GetParentFolderName(WScript.ScriptFullName), "actualizar-carburantes.ps1")
command = "powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -WindowStyle Hidden -File """ & scriptPath & """"

WScript.Quit shell.Run(command, 0, True)
