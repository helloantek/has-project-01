# Generator logo devl.dev

Narzędzie do eksportu logo devl.dev w różnych kolorach, układach i formatach plików.
Działa w przeglądarce bez serwera, bez instalacji i bez internetu.

## Uruchomienie

Otwórz `tools/logo-generator/index.html` w przeglądarce (dwuklik wystarczy).

## Co można ustawić

| Ustawienie | Opcje |
|---|---|
| Układ | poziomy (znak + nazwa), pionowy, sam znak, sam napis |
| Paleta | 6 gotowych palet z `tokens.css` + dowolne kolory (znak, litera D, napis, tło) |
| Tło | przezroczyste albo pełne |
| Wycięcie | litera D wycięta ze znaku: wersja jednokolorowa, np. do grawerów i druku |
| Zaokrąglenie znaku | 0 (kwadrat) … 8 (domyślnie) … 16 (koło) |
| Margines ochronny | 0–100% wysokości logo |
| Szerokość rastra | 16–8192 px |
| Kolory do druku (CMYK) | wartości C/M/Y/K dla każdego koloru: automatycznie z RGB albo wpisane ręcznie |

Ustawienia zapisują się w przeglądarce (`localStorage`).

## Formaty

| Format | Typ | Zastosowanie |
|---|---|---|
| `.svg` | wektor | strony WWW, aplikacje |
| `.png` | raster z alfą | dokumenty, prezentacje |
| `.jpg` | raster | miejsca bez obsługi przezroczystości; tło zawsze pełne |
| `.webp` | raster | lekkie grafiki WWW |
| `.pdf` | wektor RGB | dokumenty cyfrowe, prezentacje |
| `.eps` | wektor RGB | Illustrator, edycja ekranowa |
| `.ico` | favicon | 16/32/48 px, zawsze sam znak |
| `.pdf` CMYK | wektor, DeviceCMYK | druk offsetowy i cyfrowy, przekazanie do drukarni |
| `.eps` CMYK | wektor, DeviceCMYK | Illustrator/InDesign, DTP |

### CMYK

SVG, PNG, JPG, WebP i ICO są zawsze w RGB, bo ekrany i przeglądarki nie obsługują CMYK.
Do druku służą PDF i EPS w wersji CMYK. Kolory są w nich zapisane wprost jako C/M/Y/K, bez profilu ICC.

Wartości liczone automatycznie to proste przeliczenie z RGB i dobry punkt wyjścia. Jeśli drukarnia
albo księga znaku podaje konkretne wartości, wpisz je w sekcji „Kolory do druku (CMYK)”.
Ręcznie wpisane wartości są oznaczone jako „ręcznie”, a przycisk „Przelicz wszystkie z RGB” je kasuje.
Wybór palety też zeruje ręczne wartości. Czerń w palecie „Czarny (druk)” to czysty K 100.

**Paczka ZIP** zawiera każdy układ we wszystkich formatach, zestaw favicon
(`favicon.ico`, `favicon.svg`, `apple-touch-icon.png` 180 px, `icon-192.png`, `icon-512.png`),
folder `print-cmyk/` z PDF i EPS w CMYK dla każdego układu
oraz `settings.json` z użytymi ustawieniami.

## Wiersz poleceń (formaty wektorowe)

```bash
node scripts/generate-logos.js                       # wszystkie palety × układy → dist/logos
node scripts/generate-logos.js --presets brand --layouts horizontal,mark --formats svg,pdf
node scripts/generate-logos.js --solid --out build/brand   # z pełnym tłem
node scripts/generate-logos.js --formats pdf-cmyk,eps-cmyk  # tylko pliki do druku (CMYK)
```

## Pliki

- `logo-core.js`: geometria logo, przeliczanie RGB↔CMYK i zapis SVG, PDF i EPS (RGB lub CMYK), ICO oraz ZIP. Działa w przeglądarce i w Node, bez zależności.
- `app.js`: interfejs i eksport rastrowy przez `<canvas>`.
- `logo-generator.css`: style strony. Korzystają tylko z tokenów (`node scripts/token-audit.js --dir tools/logo-generator`).

Logo jest zbudowane z krzywych, nie z fontu, więc każdy format wygląda identycznie
niezależnie od zainstalowanych czcionek. Zasady użycia logo opisuje `specs/foundations/logo.md`.
