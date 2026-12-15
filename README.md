# DARKDROOP — Elf Underground

Statisk nettside (HTML/CSS/JS), klar for GitHub Pages.

## Kjør lokalt

```bash
python3 -m http.server 8000
# åpne http://localhost:8000
```

## Publiser på GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`.
Siden blir tilgjengelig på https://neewbi30-source.github.io/darkdroop/

## Lyd

Spilleren prøver først `audio/if-only.mp3`. Finnes ikke fila, spiller den en
innebygd synth-beat på 126 BPM (laget med Web Audio API), så knappen virker uansett.
Legg din egen MP3 i `audio/`-mappa og oppdater `TRACK` i `audio.js` om du vil bruke ekte låt.
