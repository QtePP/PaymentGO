Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
Name "PaymentGo 工作台 · 离线演练"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\PaymentGoWorkbench"
RequestExecutionLevel user
SetCompressor zlib
SetCompress off
AutoCloseWindow true
ShowInstDetails show
!define MUI_ICON "..\..\packaging\PaymentGo.ico"
!define MUI_UNICON "..\..\packaging\PaymentGo.ico"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PaymentGoWorkbench"
!define LINK "PaymentGo 工作台.lnk"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
VIProductVersion "0.1.0.0"
VIAddVersionKey "ProductName" "PaymentGo Workbench"
VIAddVersionKey "FileDescription" "PaymentGo 离线工作台安装程序"
VIAddVersionKey "FileVersion" "0.1.0"
VIAddVersionKey "LegalCopyright" "PaymentGo · Internal evaluation"

Function .onInit
!ifdef ARM64
  ${IfNot} ${IsNativeARM64}
    MessageBox MB_OK|MB_ICONSTOP "此安装包适用于 Windows ARM64。请使用与处理器相符的版本。" /SD IDOK
    Abort
  ${EndIf}
!else
  ${IfNot} ${IsNativeAMD64}
    MessageBox MB_OK|MB_ICONSTOP "此安装包适用于 Windows x64。请使用与处理器相符的版本。" /SD IDOK
    Abort
  ${EndIf}
!endif
FunctionEnd

Section "Install"
  SetShellVarContext current
  SetOutPath "$INSTDIR"
  SetOverwrite try
  ClearErrors
  File /oname=PaymentGo.new "${BINARY}"
  IfErrors Failed
  IfFileExists "$INSTDIR\PaymentGo.exe" 0 MoveNew
  Delete "$INSTDIR\PaymentGo.previous"
  ClearErrors
  Rename "$INSTDIR\PaymentGo.exe" "$INSTDIR\PaymentGo.previous"
  IfErrors Failed
  MoveNew:
  ClearErrors
  Rename "$INSTDIR\PaymentGo.new" "$INSTDIR\PaymentGo.exe"
  IfErrors Rollback
  ClearErrors
  File /oname=NOTICE.txt "${NOTICE}"
  IfErrors Rollback
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  IfErrors Rollback
  WriteRegStr HKCU "${KEY}" "DisplayName" "PaymentGo 工作台 · 离线演练"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "0.1.0"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\PaymentGo.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  CreateShortcut "$DESKTOP\${LINK}" "$INSTDIR\PaymentGo.exe"
  CreateShortcut "$SMPROGRAMS\${LINK}" "$INSTDIR\PaymentGo.exe"
  Delete "$INSTDIR\PaymentGo.previous"
  IfSilent +2
  Exec '"$INSTDIR\PaymentGo.exe"'
  Goto Finished
  Rollback:
  Delete "$INSTDIR\PaymentGo.exe"
  IfFileExists "$INSTDIR\PaymentGo.previous" 0 Failed
  Rename "$INSTDIR\PaymentGo.previous" "$INSTDIR\PaymentGo.exe"
  Failed:
  Delete "$INSTDIR\PaymentGo.new"
  MessageBox MB_OK|MB_ICONSTOP "安装未完成。请确认当前账号可以写入安装目录，退出 PaymentGo 后重试。" /SD IDOK
  Abort
  Finished:
SectionEnd

Section "Uninstall"
  SetShellVarContext current
  ClearErrors
  Delete "$INSTDIR\PaymentGo.exe"
  IfErrors 0 +3
  MessageBox MB_OK|MB_ICONSTOP "请先关闭 PaymentGo 后再卸载。" /SD IDOK
  Abort
  Delete "$INSTDIR\PaymentGo.new"
  Delete "$INSTDIR\PaymentGo.previous"
  Delete "$INSTDIR\NOTICE.txt"
  Delete "$DESKTOP\${LINK}"
  Delete "$SMPROGRAMS\${LINK}"
  DeleteRegKey HKCU "${KEY}"
  Delete "$INSTDIR\Uninstall.exe"
  RMDir "$INSTDIR"
SectionEnd
