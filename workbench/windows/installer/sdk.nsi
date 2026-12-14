Unicode true
!include "MUI2.nsh"
!include "x64.nsh"
!define DIR "$LOCALAPPDATA\Programs\PGD\${RELEASE}"
!define LINK "PaymentGo DSH ${RELEASE}.lnk"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PaymentGo-DSH-${RELEASE}"
Name "PaymentGo DSH 工作台 · ${RELEASE}"
OutFile "${OUTPUT}"
InstallDir "${DIR}"
RequestExecutionLevel user
SetCompressor zlib
SetCompress off
AutoCloseWindow true
ShowInstDetails show
ShowUninstDetails show
!define MUI_ICON "..\..\..\packaging\PaymentGo.ico"
!define MUI_UNICON "..\..\..\packaging\PaymentGo.ico"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
VIProductVersion "0.1.0.0"
VIAddVersionKey "ProductName" "PaymentGo DSH Workbench"
VIAddVersionKey "FileDescription" "PaymentGo 工作台与隔离 DSH 联调环境 · ${RELEASE}"
VIAddVersionKey "FileVersion" "0.1.0"
VIAddVersionKey "LegalCopyright" "PaymentGo · Internal evaluation"

Function .onInit
  SetShellVarContext current
  StrCpy $INSTDIR "${DIR}"
!ifdef ARM64
  ${IfNot} ${IsNativeARM64}
    MessageBox MB_OK|MB_ICONSTOP "此版本需要 Windows ARM64。" /SD IDOK
    Abort
  ${EndIf}
!else
  ${IfNot} ${IsNativeAMD64}
    MessageBox MB_OK|MB_ICONSTOP "此版本需要 Windows x64。" /SD IDOK
    Abort
  ${EndIf}
!endif
  IfFileExists "$INSTDIR\*.*" Exists
  IfFileExists "$DESKTOP\${LINK}" Exists
  IfFileExists "$SMPROGRAMS\${LINK}" Exists
  ReadRegStr $0 HKCU "${KEY}" "DisplayName"
  StrCmp $0 "" Ready
  Exists:
  MessageBox MB_OK|MB_ICONSTOP "此构建已有安装目录、快捷方式或卸载记录。请从开始菜单打开同版，或核对已有文件后再安装。不会覆盖已有目录。$\r$\n$INSTDIR" /SD IDOK
  Abort
  Ready:
FunctionEnd

!macro SaveHash FILE VALUE
  nsExec::ExecToStack '"$PLUGINSDIR\InstallCheck.exe" digest "${FILE}"'
  Pop $0
  Pop $1
  StrCmp $0 "0" 0 RegisterFailed
  WriteRegStr HKCU "${KEY}" "${VALUE}" "$1"
  IfErrors RegisterFailed
!macroend

!macro DeleteIfOwned FILE VALUE
  ReadRegStr $2 HKCU "${KEY}" "${VALUE}"
  ${If} $2 != ""
    nsExec::ExecToStack '"$PLUGINSDIR\InstallCheck.exe" digest "${FILE}"'
    Pop $0
    Pop $1
    ${If} $0 == "0"
    ${AndIf} $1 == $2
      Delete "${FILE}"
    ${EndIf}
  ${EndIf}
  DeleteRegValue HKCU "${KEY}" "${VALUE}"
!macroend

Section "Install"
  SetShellVarContext current
  StrCpy $INSTDIR "${DIR}"
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  DetailPrint "当前用户安装目录 $INSTDIR"
  DetailPrint "正在读取离线安装资源。本版使用随包 Node、DSH 与固定回执模型。"
  File /oname=InstallCheck.exe "${CHECKER}"
  File /oname=InstallerNotices.txt "${NOTICES}"
  File /oname=PaymentGo.zip "${PAYLOAD}"
  DetailPrint "正在逐项核对应用和依赖。请等待此窗口关闭。"
  nsExec::ExecToLog '"$PLUGINSDIR\InstallCheck.exe" install "$INSTDIR" "$PLUGINSDIR\PaymentGo.zip"'
  Pop $0
  StrCmp $0 "0" +3
  MessageBox MB_OK|MB_ICONSTOP "校验或写入失败。请检查安装文件、可用空间与当前用户权限。查看详细信息了解原因。已有版本保持不变。" /SD IDOK
  Abort
  ClearErrors
  SetOutPath "$INSTDIR"
  WriteUninstaller "$INSTDIR\Uninstall.exe"
  IfErrors RegisterFailed
  !insertmacro SaveHash "$INSTDIR\Uninstall.exe" "RemoveHash"
  WriteRegStr HKCU "${KEY}" "DisplayName" "PaymentGo DSH 工作台 · ${RELEASE}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "0.1.0"
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\PaymentGo-DSH.exe"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" ${KIB}
  IfErrors RegisterFailed
  IfFileExists "$DESKTOP\${LINK}" RegisterFailed
  CreateShortcut "$DESKTOP\${LINK}" "$INSTDIR\PaymentGo-DSH.exe"
  IfErrors RegisterFailed
  !insertmacro SaveHash "$DESKTOP\${LINK}" "DesktopHash"
  IfFileExists "$SMPROGRAMS\${LINK}" RegisterFailed
  CreateShortcut "$SMPROGRAMS\${LINK}" "$INSTDIR\PaymentGo-DSH.exe"
  IfErrors RegisterFailed
  !insertmacro SaveHash "$SMPROGRAMS\${LINK}" "MenuHash"
  DetailPrint "已安装到 $INSTDIR。其它版本和用户工作区保持原状。"
  IfSilent Finished
  Exec '"$INSTDIR\PaymentGo-DSH.exe"'
  IfErrors RegisterFailed
  Goto Finished
  RegisterFailed:
  MessageBox MB_OK|MB_ICONEXCLAMATION "文件已核验，快捷方式、注册或启动未完成。请从下列目录运行 PaymentGo-DSH.exe，需要时可用 Uninstall.exe 移除本版。$\r$\n$INSTDIR" /SD IDOK
  Abort
  Finished:
SectionEnd

Function un.onInit
  SetShellVarContext current
  StrCpy $INSTDIR "${DIR}"
FunctionEnd

Section "Uninstall"
  SetShellVarContext current
  StrCpy $INSTDIR "${DIR}"
  InitPluginsDir
  SetOutPath "$PLUGINSDIR"
  File /oname=InstallCheck.exe "${CHECKER}"
  DetailPrint "正在核对本版文件。只删除仍匹配清单的已安装文件。"
  nsExec::ExecToLog '"$PLUGINSDIR\InstallCheck.exe" remove "$INSTDIR"'
  Pop $0
  StrCmp $0 "0" +3
  MessageBox MB_OK|MB_ICONSTOP "卸载已停止。请关闭本版工作台，并查看详情。若文件被修改，请将变更另存到安全位置后再试。其它版本及额外资料不会被清除。" /SD IDOK
  Abort
  !insertmacro DeleteIfOwned "$DESKTOP\${LINK}" "DesktopHash"
  !insertmacro DeleteIfOwned "$SMPROGRAMS\${LINK}" "MenuHash"
  !insertmacro DeleteIfOwned "$INSTDIR\Uninstall.exe" "RemoveHash"
  DeleteRegValue HKCU "${KEY}" "DisplayName"
  DeleteRegValue HKCU "${KEY}" "DisplayVersion"
  DeleteRegValue HKCU "${KEY}" "DisplayIcon"
  DeleteRegValue HKCU "${KEY}" "InstallLocation"
  DeleteRegValue HKCU "${KEY}" "UninstallString"
  DeleteRegValue HKCU "${KEY}" "EstimatedSize"
  DeleteRegValue HKCU "${KEY}" "NoModify"
  DeleteRegValue HKCU "${KEY}" "NoRepair"
  DeleteRegKey /ifempty HKCU "${KEY}"
  RMDir "$INSTDIR"
  DetailPrint "本版已移除，已保留用户数据和其它版本。"
SectionEnd
