# Servidor local do Habit. Nao precisa instalar nada: usa o PowerShell que ja vem no Windows.
# Uso normal: clique duas vezes em "Abrir Habit.bat".
param(
  [int]$Porta = 4787,
  [switch]$SemNavegador
)

$raiz = [IO.Path]::GetFullPath((Split-Path -Parent $MyInvocation.MyCommand.Path))
$endereco = "http://localhost:$Porta/"

$tipos = @{
  '.html' = 'text/html; charset=utf-8';   '.js'   = 'text/javascript; charset=utf-8'
  '.mjs'  = 'text/javascript; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.json' = 'application/json; charset=utf-8'; '.webmanifest' = 'application/manifest+json; charset=utf-8'
  '.svg'  = 'image/svg+xml'; '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.webp' = 'image/webp'
  '.ico'  = 'image/x-icon'; '.woff2' = 'font/woff2'; '.md' = 'text/plain; charset=utf-8'
  '.txt'  = 'text/plain; charset=utf-8'
}

$servidor = New-Object System.Net.HttpListener
$servidor.Prefixes.Add($endereco)
try {
  $servidor.Start()
} catch {
  # A porta e fixa de proposito: seus dados ficam guardados no navegador, presos a este endereco.
  Write-Host ""
  Write-Host "  A porta $Porta ja esta em uso. Se o Habit ja estiver aberto, e so usar a janela do navegador."
  if (-not $SemNavegador) { Start-Process $endereco }
  Start-Sleep -Seconds 4
  exit 1
}

Write-Host ""
Write-Host "  Habit aberto em $endereco"
Write-Host "  Deixe esta janela aberta enquanto usa. Para fechar, aperte Ctrl+C ou feche a janela."
Write-Host ""
if (-not $SemNavegador) { Start-Process $endereco }

try {
  while ($servidor.IsListening) {
    $contexto = $servidor.GetContext()
    $resposta = $contexto.Response
    try {
      $caminho = [Uri]::UnescapeDataString($contexto.Request.Url.AbsolutePath).TrimStart('/')
      if ($caminho -eq '' -or $caminho.EndsWith('/')) { $caminho += 'index.html' }
      $arquivo = [IO.Path]::GetFullPath([IO.Path]::Combine($raiz, $caminho))

      # So entrega arquivos que estao dentro da pasta do projeto.
      $dentro = $arquivo.StartsWith($raiz + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)
      if ($dentro -and [IO.File]::Exists($arquivo)) {
        $extensao = [IO.Path]::GetExtension($arquivo).ToLowerInvariant()
        $tipo = $tipos[$extensao]
        if (-not $tipo) { $tipo = 'application/octet-stream' }
        $bytes = [IO.File]::ReadAllBytes($arquivo)
        $resposta.ContentType = $tipo
        $resposta.Headers['Cache-Control'] = 'no-cache'
        $resposta.ContentLength64 = $bytes.Length
        if ($contexto.Request.HttpMethod -ne 'HEAD') { $resposta.OutputStream.Write($bytes, 0, $bytes.Length) }
      } else {
        $resposta.StatusCode = 404
        $bytes = [Text.Encoding]::UTF8.GetBytes('404')
        $resposta.OutputStream.Write($bytes, 0, $bytes.Length)
      }
    } catch {
      # O navegador pode cancelar um pedido no meio. Isso nao deve derrubar o servidor.
      try { $resposta.StatusCode = 500 } catch { }
    } finally {
      try { $resposta.Close() } catch { }
    }
  }
} finally {
  $servidor.Close()
}
