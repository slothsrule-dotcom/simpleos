; SimpleOS branded welcome screen for electron-builder NSIS assisted installer.
; This keeps the tested NSIS installer logic and changes only the welcome page.
!macro customWelcomePage
  !define MUI_WELCOMEPAGE_TITLE "Welcome to SimpleOS"
  !define MUI_WELCOMEPAGE_TEXT "Your computer, made simple.$\r$\n$\r$\nSimpleOS gives you an easier place to find photos, files, and the internet.$\r$\n$\r$\nThis setup installs SimpleOS for your Windows account. Windows remains available, and you can uninstall SimpleOS at any time."
  !insertmacro MUI_PAGE_WELCOME
!macroend
