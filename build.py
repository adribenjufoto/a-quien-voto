# Genera docs/index.html (documento completo para GitHub Pages) a partir de index.html (versión artifact)
from pathlib import Path
root = Path(__file__).parent
src = (root / 'index.html').read_text()
head = '''<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="Desliza propuestas sin saber de qué partido son y descubre con cuál coincides más.">
<meta name="theme-color" content="#161A26">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="¿A quién voto?">
<meta property="og:title" content="¿A quién voto?">
<meta property="og:description" content="Desliza propuestas sin saber de qué partido son y descubre con cuál coincides más.">
<link rel="icon" href="icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="manifest" href="manifest.json">
<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px);box-sizing:border-box;height:100%}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>
'''
i = src.index('<div class="app"')
out = head + src[:i] + '</head>\n<body>\n' + src[i:] + '\n</body>\n</html>\n'
(root / 'docs' / 'index.html').write_text(out)
print('ok', len(out))
