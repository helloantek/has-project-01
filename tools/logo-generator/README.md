# Generator logo

Narzędzie do generowania logotypów w różnych kolorach i formatach plików, także w CMYK do druku.
Działa w przeglądarce bez serwera, bez instalacji i bez internetu. Pliki nie są nigdzie wysyłane.

## Uruchomienie

Otwórz `tools/logo-generator/index.html` w przeglądarce (dwuklik wystarczy).

## Źródło logo

**Własny plik** (domyślnie): przeciągnij plik na stronę albo kliknij pole wgrywania.

| Plik | Co się dzieje | Możliwości |
|---|---|---|
| **SVG** (zalecany) | zamiana na ścieżki wektorowe | zmiana każdego koloru osobno albo całego logo na jeden kolor; wszystkie formaty, w tym wektorowe PDF/EPS w RGB i CMYK |
| PNG, JPG, WebP | obraz zostaje w pikselach | jeden wspólny kolor, usunięcie białego tła, przycięcie; PDF z osadzonym obrazem (RGB lub CMYK); bez EPS |

Przy imporcie SVG generator rozpoznaje kształty (`path`, `rect`, `circle`, `ellipse`, `line`,
`polyline`, `polygon`), grupy, przekształcenia, `<use>`, style CSS i klasy, `currentColor`,
przezroczystość i style linii. Skrypty i odwołania zewnętrzne są usuwane. Niektóre elementy
nie są przenoszone, a generator pokazuje wtedy ostrzeżenie:

- **tekst**: zamień go na krzywe przed eksportem (Illustrator: „Utwórz kontury”, Figma: „Outline”);
- gradienty: zastępuje je pierwszy kolor gradientu;
- osadzone obrazy, filtry, maski i ścieżki przycinające: są pomijane;
- linie przerywane: stają się ciągłe.

Wgrany plik (do 3 MB) jest zapamiętywany w przeglądarce, więc po odświeżeniu strony nie trzeba go wgrywać ponownie.

**Logo przykładowe**: wbudowane, neutralne logo („brand”) z układami (poziomy, pionowy, sam znak, sam napis) i 6 paletami z `tokens.css`.

## Wspólne ustawienia

| Ustawienie | Opcje |
|---|---|
| Tło | przezroczyste albo pełne w wybranym kolorze |
| Margines ochronny | 0–100% krótszego boku logo |
| Przycięcie | usuwa puste marginesy z pliku źródłowego |
| Szerokość rastra | 16–8192 px |
| Kolory do druku (CMYK) | wartości C/M/Y/K dla każdego koloru: automatycznie z RGB albo wpisane ręcznie |

## Formaty

| Format | Typ | Zastosowanie |
|---|---|---|
| `.svg` | wektor | strony WWW, aplikacje |
| `.png` | raster z alfą | dokumenty, prezentacje |
| `.jpg` | raster | miejsca bez obsługi przezroczystości; tło zawsze pełne |
| `.webp` | raster | lekkie grafiki WWW |
| `.pdf` | wektor RGB | dokumenty cyfrowe, prezentacje |
| `.eps` | wektor RGB | Illustrator, edycja ekranowa |
| `.ico` | favicon | 16/32/48 px (logo wpasowane w kwadrat) |
| `.pdf` CMYK | wektor, DeviceCMYK | druk offsetowy i cyfrowy, przekazanie do drukarni |
| `.eps` CMYK | wektor, DeviceCMYK | Illustrator/InDesign, DTP |

### CMYK

SVG, PNG, JPG, WebP i ICO są zawsze w RGB, bo ekrany i przeglądarki nie obsługują CMYK.
Do druku służą PDF i EPS w wersji CMYK. Kolory są w nich zapisane wprost jako C/M/Y/K, bez profilu ICC.

Wartości liczone automatycznie to proste przeliczenie z RGB i dobry punkt wyjścia. Jeśli drukarnia
albo księga znaku podaje konkretne wartości, wpisz je w sekcji „Kolory do druku (CMYK)”.
Ręcznie wpisane wartości są oznaczone jako „ręcznie”, a przycisk „Przelicz wszystkie z RGB” je kasuje.
Obraz rastrowy w wielu kolorach jest przeliczany na CMYK piksel po pikselu. Po włączeniu opcji „Jeden kolor” można wpisać jego dokładne CMYK.

**Paczka ZIP** zawiera logo we wszystkich dostępnych formatach (dla logo przykładowego: każdy układ),
folder `print-cmyk/` z PDF i EPS w CMYK, zestaw favicon (`favicon.ico`, `favicon.svg`,
`apple-touch-icon.png` 180 px, `icon-192.png`, `icon-512.png`) oraz `settings.json` z użytymi ustawieniami.

## Wiersz poleceń (tylko logo przykładowe, formaty wektorowe)

```bash
node scripts/generate-logos.js                       # wszystkie palety × układy → dist/logos
node scripts/generate-logos.js --presets brand --layouts horizontal,mark --formats svg,pdf
node scripts/generate-logos.js --solid --out build/brand   # z pełnym tłem
node scripts/generate-logos.js --formats pdf-cmyk,eps-cmyk  # tylko pliki do druku (CMYK)
```

## Pliki

- `logo-core.js`: geometria logo przykładowego, czytanie ścieżek SVG, przeliczanie RGB↔CMYK i zapis SVG, PDF i EPS (RGB lub CMYK), PDF z obrazem, ICO oraz ZIP. Działa w przeglądarce i w Node, bez zależności.
- `custom-source.js`: import własnych plików (SVG → ścieżki wektorowe; PNG/JPG/WebP → piksele).
- `app.js`: interfejs i eksport rastrowy przez `<canvas>`.
- `logo-generator.css`: style strony. Korzystają tylko z tokenów (`node scripts/token-audit.js --dir tools/logo-generator`).
