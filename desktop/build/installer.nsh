; Ajouts à l'installateur Windows (electron-builder l'inclut automatiquement).

; Désinstallation : retire aussi le lancement à l'ouverture de session (réglage de l'app)
; et les fichiers ouverts depuis l'app. Les données (devoirs, notes, connexions) sont effacées
; par electron-builder (deleteAppDataOnUninstall).
; Une mise à jour désinstalle l'ancienne version avec --updated : rien n'est alors retiré.
!macro customUnInstall
  ${ifNot} ${isUpdated}
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "fr.perso.pronoteuga"
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run" "fr.perso.pronoteuga"
    RMDir /r "$TEMP\Pronote UGA"
  ${endIf}
!macroend
