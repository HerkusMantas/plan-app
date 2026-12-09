; Tauri's installer only offers the desktop shortcut as a checkbox on the finish page.
; Plan APP always creates one, because users start the app from the desktop.
; CreateOrUpdateDesktopShortcut is defined in Tauri's installer.nsi; the uninstaller
; already removes the shortcut, so nothing is needed on that side.
!macro NSIS_HOOK_POSTINSTALL
  Call CreateOrUpdateDesktopShortcut
!macroend
