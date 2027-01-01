$ErrorActionPreference = 'Stop'
$root = [System.IO.Path]::GetFullPath($PSScriptRoot)
$rootPrefix = $root.TrimEnd('\') + '\'
$listener = [System.Net.Sockets.TcpListener]::new([System.Net.IPAddress]::Loopback, 0)
$listener.Start()
$port = ([System.Net.IPEndPoint]$listener.LocalEndpoint).Port
$url = "http://127.0.0.1:$port/"

Write-Host ""
Write-Host "Novogodnyaya istoriya is opening in your browser." -ForegroundColor Cyan
Write-Host "Keep this window open while playing."
Write-Host "Close this window to stop the local game server."
Start-Process $url

$mime = @{
    '.html' = 'text/html; charset=utf-8'
    '.js' = 'text/javascript; charset=utf-8'
    '.mjs' = 'text/javascript; charset=utf-8'
    '.css' = 'text/css; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.png' = 'image/png'
    '.jpg' = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.webp' = 'image/webp'
    '.gif' = 'image/gif'
    '.svg' = 'image/svg+xml'
    '.ico' = 'image/x-icon'
    '.mp3' = 'audio/mpeg'
    '.ogg' = 'audio/ogg'
    '.wav' = 'audio/wav'
    '.woff' = 'font/woff'
    '.woff2' = 'font/woff2'
    '.ttf' = 'font/ttf'
    '.wasm' = 'application/wasm'
}

try {
    while ($true) {
        $client = $listener.AcceptTcpClient()
        $reader = $null
        try {
            $client.ReceiveTimeout = 5000
            $stream = $client.GetStream()
            $reader = [System.IO.StreamReader]::new($stream, [System.Text.Encoding]::ASCII, $false, 1024, $true)
            $requestLine = $reader.ReadLine()
            if ([string]::IsNullOrWhiteSpace($requestLine)) { continue }
            while ($true) {
                $line = $reader.ReadLine()
                if ($null -eq $line -or $line -eq '') { break }
            }

            $parts = $requestLine.Split(' ')
            if ($parts.Length -lt 2) { continue }
            $method = $parts[0]
            if ($method -ne 'GET' -and $method -ne 'HEAD') {
                $status = '405 Method Not Allowed'
                $body = [System.Text.Encoding]::UTF8.GetBytes('Method not allowed')
                $contentType = 'text/plain; charset=utf-8'
            } else {
                $requestPath = $parts[1].Split('?')[0]
                $relative = [System.Uri]::UnescapeDataString($requestPath.TrimStart('/')).Replace('/', [System.IO.Path]::DirectorySeparatorChar)
                if ([string]::IsNullOrWhiteSpace($relative)) { $relative = 'index.html' }
                $filePath = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($root, $relative))

                if (-not $filePath.StartsWith($rootPrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
                    $status = '403 Forbidden'
                    $body = [System.Text.Encoding]::UTF8.GetBytes('Forbidden')
                    $contentType = 'text/plain; charset=utf-8'
                } elseif (Test-Path -LiteralPath $filePath -PathType Container) {
                    $filePath = Join-Path $filePath 'index.html'
                    if (Test-Path -LiteralPath $filePath -PathType Leaf) {
                        $status = '200 OK'
                        $body = [System.IO.File]::ReadAllBytes($filePath)
                        $extension = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
                        $contentType = $mime[$extension]
                        if (-not $contentType) { $contentType = 'application/octet-stream' }
                    } else {
                        $status = '404 Not Found'
                        $body = [System.Text.Encoding]::UTF8.GetBytes('Not found')
                        $contentType = 'text/plain; charset=utf-8'
                    }
                } elseif (Test-Path -LiteralPath $filePath -PathType Leaf) {
                    $status = '200 OK'
                    $body = [System.IO.File]::ReadAllBytes($filePath)
                    $extension = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
                    $contentType = $mime[$extension]
                    if (-not $contentType) { $contentType = 'application/octet-stream' }
                } else {
                    $status = '404 Not Found'
                    $body = [System.Text.Encoding]::UTF8.GetBytes('Not found')
                    $contentType = 'text/plain; charset=utf-8'
                }
            }

            $headerText = "HTTP/1.1 $status`r`nContent-Type: $contentType`r`nContent-Length: $($body.Length)`r`nCache-Control: no-cache`r`nConnection: close`r`nX-Content-Type-Options: nosniff`r`n`r`n"
            $header = [System.Text.Encoding]::ASCII.GetBytes($headerText)
            $stream.Write($header, 0, $header.Length)
            if ($method -ne 'HEAD') { $stream.Write($body, 0, $body.Length) }
            $stream.Flush()
        } catch {
            # Browser connections may close while loading files.
        } finally {
            if ($reader) { $reader.Dispose() }
            $client.Close()
        }
    }
} finally {
    $listener.Stop()
}
