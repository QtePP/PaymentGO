Unicode true
!include "MUI2.nsh"
Name "PaymentGo 演练版"
OutFile "${OUTPUT}"
InstallDir "$LOCALAPPDATA\Programs\PaymentGoReview"
RequestExecutionLevel user
SetCompressor /SOLID lzma
AutoCloseWindow true
ShowInstDetails show
!define MUI_ICON "PaymentGo.ico"
!define MUI_UNICON "PaymentGo.ico"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\PaymentGoReview"
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "SimpChinese"
VIProductVersion "0.2.0.0"
VIAddVersionKey "ProductName" "PaymentGo Review"
VIAddVersionKey "FileDescription" "PaymentGo 演练版安装程序"
VIAddVersionKey "FileVersion" "0.2.0"
VIAddVersionKey "LegalCopyright" "PaymentGo · Internal evaluation"
Section "Install"
 SetShellVarContext current
 SetOutPath "$INSTDIR"
 SetOverwrite try
 ClearErrors
 File /oname=PaymentGo.exe "${BINARY}"
 IfErrors 0 +3
 MessageBox MB_OK|MB_ICONSTOP "写入失败。请退出 PaymentGo，等待本机服务停止后重试。"
 Abort
 SetOverwrite on
 File "PaymentGo.ico"
 File "Go-LICENSE.txt"
 File "NSIS-COPYING.txt"
 File /oname=Lucide-LICENSE.txt "../web/vendor/LICENSE"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 CreateShortcut "$DESKTOP\PaymentGo 演练版.lnk" "$INSTDIR\PaymentGo.exe" "" "$INSTDIR\PaymentGo.ico"
 CreateShortcut "$SMPROGRAMS\PaymentGo 演练版.lnk" "$INSTDIR\PaymentGo.exe" "" "$INSTDIR\PaymentGo.ico"
 WriteRegStr HKCU "${KEY}" "DisplayName" "PaymentGo 演练版"
 WriteRegStr HKCU "${KEY}" "DisplayVersion" "0.2.0"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\PaymentGo.ico"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 WriteRegDWORD HKCU "${KEY}" "NoModify" 1
 WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
 IfSilent +2
 Exec '"$INSTDIR\PaymentGo.exe"'
SectionEnd

Section "Uninstall"
 SetShellVarContext current
 ClearErrors
 Delete "$INSTDIR\PaymentGo.exe"
 IfErrors 0 +3
 MessageBox MB_OK|MB_ICONSTOP "请关闭 PaymentGo，等待服务退出后再卸载。"
 Abort
 Delete "$INSTDIR\PaymentGo.ico"
 Delete "$INSTDIR\Go-LICENSE.txt"
 Delete "$INSTDIR\NSIS-COPYING.txt"
 Delete "$INSTDIR\Lucide-LICENSE.txt"
 Delete "$DESKTOP\PaymentGo 演练版.lnk"
 Delete "$SMPROGRAMS\PaymentGo 演练版.lnk"
 DeleteRegKey HKCU "${KEY}"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
