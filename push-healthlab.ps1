$ErrorActionPreference = 'Stop'
$repo = 'e:\2026\HealthLab'

function Invoke-Git {
    param([string[]]$GitArgs)
    & git -C $repo @GitArgs
    if ($LASTEXITCODE -ne 0) {
        throw "git $($GitArgs -join ' ') failed with exit code $LASTEXITCODE"
    }
}

$origin = & git -C $repo remote get-url origin 2>$null
if ($LASTEXITCODE -eq 0) {
    Invoke-Git @('remote', 'set-url', 'origin', 'https://github.com/Awdhesh09/HealthLab.git')
} else {
    Invoke-Git @('remote', 'add', 'origin', 'https://github.com/Awdhesh09/HealthLab.git')
}
Invoke-Git @('config', 'user.name', 'Awdhesh09')
Invoke-Git @('config', 'user.email', '112650692+Awdhesh09@users.noreply.github.com')
Invoke-Git @('add', '-A')
& git -C $repo diff --cached --quiet
if ($LASTEXITCODE -eq 1) {
    Invoke-Git @('commit', '-m', 'Add HealthLab application')
} elseif ($LASTEXITCODE -ne 0) {
    throw "git diff --cached failed with exit code $LASTEXITCODE"
}
Invoke-Git @('fetch', 'origin', 'main')
Invoke-Git @('merge', '--no-edit', '--allow-unrelated-histories', '-s', 'ours', 'origin/main')
Invoke-Git @('push', '-u', 'origin', 'main')
Invoke-Git @('status', '--short', '--branch')
