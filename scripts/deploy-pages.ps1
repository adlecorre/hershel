# Publie le site jouable sur GitHub Pages (branche gh-pages).
#
# La CI ne peut pas construire le site : l'APK n'est pas dans le dépôt. Le build se fait
# donc ici, avec les données de generated/, et le résultat est poussé sur une branche
# orpheline gh-pages, réécrite à chaque fois (un seul commit, aucun historique).
# main ne contient jamais de données du jeu ; supprimer gh-pages retire tout.
#
# Usage, depuis la racine du dépôt :  .\scripts\deploy-pages.ps1
# Pas de « Stop » : PowerShell 5.1 traiterait les messages de git sur stderr comme des
# erreurs. Chaque commande externe est vérifiée par son code de retour (Assert-Ok).
$ErrorActionPreference = 'Continue'

function Assert-Ok([string]$step) {
  if ($LASTEXITCODE -ne 0) { throw "Échec : $step (code $LASTEXITCODE)" }
}

$root = Split-Path -Parent $PSScriptRoot
if (-not (Test-Path "$root\generated\curious-village\puzzles.json")) {
  throw 'Données absentes : lancer d''abord « python pipeline/build.py ».'
}

# Le build prend tous les croquis du dossier, commités ou non : un fichier gardé en local
# (droits d'un tiers, essai) partirait sur le site. On refuse de publier dans ce cas.
$sketches = "web/src/assets/croquis"
$tracked = @(git -C $root ls-files -- $sketches | ForEach-Object { Split-Path -Leaf $_ })
$local = @(Get-ChildItem "$root\$sketches" -File | Where-Object { $tracked -notcontains $_.Name })
if ($local.Count -gt 0) {
  throw ("Croquis non commités dans $sketches (ils seraient publiés) : " +
    (($local | ForEach-Object { $_.Name }) -join ', ') + '. Les déplacer hors du dossier avant de publier.')
}

Push-Location "$root\web"
try {
  npm run build
  Assert-Ok 'build'
} finally {
  Pop-Location
}

$remote = git -C $root remote get-url origin
Assert-Ok 'remote'
$source = git -C $root rev-parse --short HEAD
Assert-Ok 'rev-parse'

$out = Join-Path ([System.IO.Path]::GetTempPath()) "hershel-pages-$PID"
if (Test-Path $out) { Remove-Item -Recurse -Force $out }
Copy-Item -Recurse "$root\web\dist" $out
# Cache du pipeline : inutile au site.
Get-ChildItem $out -Recurse -Force -Filter '.cache.json' | Remove-Item -Force
# Sans ce fichier, GitHub passe le site dans Jekyll, qui ignore les fichiers en « _ » ou « . ».
New-Item -ItemType File "$out\.nojekyll" | Out-Null

Push-Location $out
try {
  git init -q -b gh-pages
  Assert-Ok 'init'
  # Fichiers publiés octet pour octet, sans conversion des fins de ligne.
  git config core.autocrlf false
  git add -A
  Assert-Ok 'add'
  git commit -q -m "Publication du site ($source)"
  Assert-Ok 'commit'
  git push -q --force $remote gh-pages
  Assert-Ok 'push'
} finally {
  Pop-Location
  Remove-Item -Recurse -Force $out
}
Write-Output "Publié depuis $source sur la branche gh-pages."
