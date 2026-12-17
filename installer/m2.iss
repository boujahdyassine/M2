; Inno Setup script for M2 (Windows 10 / 11 x64).
; Build: cargo build --release, then:
;   iscc installer\m2.iss
; Output: installer\Output\M2-setup-<version>.exe

#define AppName "M2"
#ifndef AppVersion
  #define AppVersion "0.4.2"
#endif
#define AppExe "M2.exe"

#ifdef Arm64
  #define Arch "arm64"
  #define Suffix "-arm64"
  #ifndef BinDir
    #define BinDir "..\target\aarch64-pc-windows-msvc\release"
  #endif
#else
  #define Arch "x64compatible"
  #define Suffix ""
  #ifndef BinDir
    #define BinDir "..\target\release"
  #endif
#endif

[Setup]
AppId={{9C3B4E21-7A82-4D1F-8B65-3E19F0A4C722}
AppName={#AppName}
AppVersion={#AppVersion}
AppPublisher=M2
DefaultDirName={autopf}\{#AppName}
DefaultGroupName={#AppName}
DisableProgramGroupPage=yes
; Per-user install by default (no UAC prompt); the user can pick all-users instead.
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed={#Arch}
ArchitecturesInstallIn64BitMode={#Arch}
MinVersion=10.0
OutputBaseFilename=M2-setup-{#AppVersion}{#Suffix}
Compression=lzma2/ultra
SolidCompression=yes
WizardStyle=modern
SetupIconFile=..\assets\icon\icon.ico
UninstallDisplayIcon={app}\{#AppExe}
CloseApplications=yes

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: unchecked

[Files]
Source: "{#BinDir}\{#AppExe}"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\README.md"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\LICENSE"; DestDir: "{app}"; Flags: ignoreversion
Source: "..\PRIVACY.md"; DestDir: "{app}"; Flags: ignoreversion

[Icons]
Name: "{group}\{#AppName}"; Filename: "{app}\{#AppExe}"
Name: "{group}\Uninstall {#AppName}"; Filename: "{uninstallexe}"
Name: "{autodesktop}\{#AppName}"; Filename: "{app}\{#AppExe}"; Tasks: desktopicon

[Registry]
; m2:// links (jam invites & toast notifications). HKA is HKCU for per-user installs, HKLM for all-users.
Root: HKA; Subkey: "Software\Classes\m2"; ValueType: string; ValueName: ""; ValueData: "URL:M2 Protocol"; Flags: uninsdeletekey
Root: HKA; Subkey: "Software\Classes\m2"; ValueType: string; ValueName: "URL Protocol"; ValueData: ""
Root: HKA; Subkey: "Software\Classes\m2\DefaultIcon"; ValueType: string; ValueName: ""; ValueData: """{app}\{#AppExe}"",0"
Root: HKA; Subkey: "Software\Classes\m2\shell\open\command"; ValueType: string; ValueName: ""; ValueData: """{app}\{#AppExe}"" ""%1"""
; Settings > General > Open when you sign in writes this value; remove on uninstall.
Root: HKCU; Subkey: "Software\Microsoft\Windows\CurrentVersion\Run"; ValueType: none; ValueName: "M2"; Flags: uninsdeletevalue dontcreatekey

[UninstallDelete]
Type: filesandordirs; Name: "{userappdata}\M2\data\updates"
Type: files; Name: "{userprograms}\{#AppName}\{#AppName}.lnk"
Type: dirifempty; Name: "{userprograms}\{#AppName}"

[Run]
Filename: "{app}\{#AppExe}"; Description: "{cm:LaunchProgram,{#AppName}}"; Flags: nowait postinstall skipifsilent
