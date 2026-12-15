# Plan wdrożenia „Nowego kształtu pracy”

Analiza przewodnika *Nowy kształt pracy* oraz plan wdrożenia opisanego w nim podejścia, rozpisany na fazy, role, metryki i pierwsze 10 dni.

---

## 1. Analiza dokumentu

### 1.1. Teza główna

AI w większości zespołów przyspiesza pojedyncze osoby, ale **nie zmienia sposobu pracy zespołu**. Wynika to z braku dwóch warstw:

1. **System kontekstu.** To wspólne, uporządkowane miejsce, z którego ludzie i agenci czytają i do którego zapisują. Dzięki niemu wiedza się kumuluje, zamiast ginąć w jednorazowych czatach.
2. **Fabryki AI.** To wspólne systemy agentów, które są **wyspecjalizowane, współdzielone i nadzorowane**. Kilka osób je buduje i utrzymuje, a reszta zespołu korzysta z wyników.

Kolejność jest ważna: najpierw kontekst, potem fabryki. Fabryka bez kontekstu to tylko lepszy prompt.

### 1.2. Kluczowe zasady (do przeniesienia 1:1)

| Obszar | Zasada z dokumentu | Co to znaczy w praktyce |
|---|---|---|
| Wyzwalacze | Praca firmy zaczyna się od **harmonogramu** albo od **zdarzenia** | Każdą fabrykę trzeba podpiąć pod cron albo pod event, a nie pod „ktoś pamięta, żeby zapytać” |
| Ontologia | Zacznij od kilku głównych baz i relacji między nimi | Projekty, Zadania, Dokumenty, Osoby, Zespoły, Spotkania (+ Klienci). Każdy projekt ma DRI |
| Struktura fraktalna | Odrobina struktury także w bazach tymczasowych | Szkice z wersją i datą zamiast luźnych stron |
| Synchronizacja | Jeden punkt dostępu dla agentów zamiast kilkudziesięciu integracji | „Hurtownia kontekstu”: dane z narzędzi zewnętrznych są synchronizowane do systemu kontekstu |
| Uprawnienia | Uprawnienia grupowe, a do tego kontrola na poziomie kolumn i wierszy | Dostęp nadawany grupom, nie pojedynczym osobom. Dane wrażliwe w osobnych kolumnach |
| Walidacja | System blokuje dane niekompletne, a AI pilnuje jakości treści | Wymagane pola, szablony, agent sprawdzający kompletność |
| Higiena | Największy wróg to kontekst nieaktualny | Agent-„ogrodnik” wyłapuje strony nieaktualne, osierocone i bez właściciela |
| Dostawca modeli | Nie wiąż przestrzeni pracy z jednym dostawcą LLM | Kontekst jest Twoją własnością, modele bierzesz w „wynajem” |
| Start | Najprostsza fabryka: baza + status + agent uruchamiany na „Do zrobienia” | 5 minut konfiguracji, rozbudowa dopiero na podstawie realnych błędów |
| Ryzyko | Najpierw *shadow run*, potem mały wolumen, na końcu pełna skala | Najpierw szkice bez skutków, potem próbka, potem produkcja |
| Jakość | Wersjonuj prompty, a jakość mierz evalami | Baza „Wersje promptów” (Testowy/Produkcyjny/Wycofany) oraz zestaw przypadków testowych z kryteriami |

### 1.3. Uwagi krytyczne

- **To materiał dostawcy (Notion).** Teza „synchronizuj wszystko do jednego systemu kontekstu” jest rozsądna, ale to też rekomendacja sprzedażowa. Dokument ostrzega przed uzależnieniem od dostawcy modeli, a jednocześnie promuje uzależnienie od dostawcy przestrzeni pracy. **Wniosek:** ontologię trzeba zaprojektować tak, żeby dała się wyeksportować (proste typy, jawne relacje, opisy w Markdown).
- **Liczby typu „1000×” nie mają uzasadnienia.** Do planu trzeba dodać własny pomiar stanu wyjściowego, bo bez niego nie da się wykazać efektu.
- **Brakujące tematy:** koszty tokenów i budżety, *prompt injection* (np. fabryka czytająca maile od klientów), RODO i retencja transkrypcji spotkań, zgoda uczestników na nagrywanie, odpowiedzialność za decyzje agentów. Plan poniżej je uzupełnia.
- **Błąd redakcyjny:** tabela „Przed/Po” jest w pliku powtórzona, a tabela „Skala się opłaca” ma zdublowane wiersze (prawdopodobnie artefakt eksportu).

### 1.4. Punkt wyjścia: to repozytorium

To repozytorium (system projektowy) już realizuje zalążek tego podejścia, tylko w małej skali:

| Element z przewodnika | Odpowiednik w repo |
|---|---|
| Instrukcje dla agentów / umiejętność | `CLAUDE.md` (zasady, struktura, częste błędy) |
| Ustrukturyzowany kontekst z ontologią | `specs/` (foundations → tokens → components) oraz trójwarstwowy model tokenów |
| Walidacja | `scripts/token-audit.js` (twarda reguła z kodem wyjścia 0/1) |
| Eval regułowy | Ten sam audyt, który działa jako automatyczna ocena wyniku agenta |

Dzięki temu design system jest naturalnym poligonem dla pierwszej fabryki z mierzalnym wynikiem (patrz Faza 2).

---

## 2. Założenia (do potwierdzenia)

- **System kontekstu: Notion** (MCP już podłączony). Linear zostaje źródłem prawdy dla zadań inżynierskich i jest synchronizowany do Notion. Granola zostaje źródłem spotkań. Figma i GitHub to źródła artefaktów.
- **Uruchamianie agentów:** Notion Custom Agents dla prostych fabryk, a Claude Code / Claude Managed Agents dla fabryk pracujących na repozytorium. Model jest wymienny i zapisywany przy każdym uruchomieniu.
- **Zakres pilota:** jeden zespół (5–15 osób) przez około 10 tygodni, a dopiero potem decyzja o rozszerzeniu.

---

## 3. Fazy wdrożenia

### Faza 0: Przygotowanie (tydzień 1)

**Cel:** decyzje, właściciele i stan wyjściowy.

| # | Działanie | Wynik |
|---|---|---|
| 0.1 | Wyznaczyć **sponsora**, **architekta kontekstu** i 1–2 **budowniczych fabryk** (osoby, które już najwięcej eksperymentują z AI) | Lista ról z nazwiskami |
| 0.2 | Inwentaryzacja źródeł wiedzy: gdzie dziś leżą projekty, decyzje, spotkania, specyfikacje, zadania | Mapa źródeł z oznaczeniem, które jest źródłem prawdy |
| 0.3 | Inwentaryzacja powtarzalnych zadań: 30 minut warsztatu z zespołem, lista z częstotliwością i czasem trwania | Backlog kandydatów na fabryki |
| 0.4 | Pomiar stanu wyjściowego (patrz sekcja 6): 10 pytań testowych do agenta oraz czas wybranych zadań | Arkusz stanu wyjściowego |
| 0.5 | Spisanie zasad bezpieczeństwa dla agentów (sekcja 5) | 1 strona z zasadami |

### Faza 1: Minimalny system kontekstu (tygodnie 2–4)

**Cel:** agent odpowiada na pytania o projekty, poruszając się po relacjach, a nie zgadując słowa kluczowe.

**1.1. Ontologia v1.** To tylko 6 baz. Więcej nie dodajemy, dopóki nie pojawi się realna potrzeba.

```
Zespoły ──< Osoby (Przełożony → Osoby)
   │           │
   └──< Projekty (DRI → Osoby, Zespół → Zespoły, Status, Kwartał)
            │
            ├──< Zadania       (sync z Linear, Właściciel → Osoby)
            ├──< Dokumenty     (Typ: spec/decyzja/notatka, Właściciel, Data przeglądu)
            └──< Spotkania     (sync z Granola, Uczestnicy → Osoby)
```

- Wymagane pola: każdy projekt ma **DRI** i **Status**, a każdy dokument ma **Właściciela** i **Datę przeglądu** (potrzebną do walki z dezaktualizacją).
- Opcjonalnie: baza **Plany kwartalne** jako węzeł spinający („IV kwartał 2026” → projekty, spotkania, dokumenty).

**1.2. Przestrzenie i uprawnienia**
- Dostęp nadawany wyłącznie przez grupy (zespoły). Bez ręcznego udostępniania pojedynczych dokumentów.
- Dane wrażliwe trafiają do osobnych kolumn lub baz o ograniczonym dostępie.
- Agenci mają **osobne konta lub integracje** z minimalnym zakresem: na start odczyt wszystkiego i zapis tylko do wskazanych baz.

**1.3. Synchronizacja**
- Granola → baza Spotkania (podsumowanie, uczestnicy, relacja do projektu).
- Linear → baza Zadania (jednokierunkowo, Linear pozostaje źródłem prawdy).
- GitHub i Figma: na start tylko linki w Projektach/Dokumentach, a pełny sync dopiero przy realnej potrzebie.

**1.4. Instrukcje dla agentów**
- Strona „Jak pracować w naszym systemie kontekstu” określa, gdzie zapisywać, jak nazywać i jak łączyć relacje. To odpowiednik `CLAUDE.md` dla całego zespołu.
- Wspólne instrukcje systemowe lub umiejętność w agentach osobistych każdej osoby, żeby wszyscy agenci pisali w te same miejsca.

**1.5. Migracja**
- Nie przenosimy archiwum. Przenosimy tylko aktywne projekty i dokumenty z ostatnich 3 miesięcy, a resztę zostawiamy jako „archiwum, tylko odczyt”.

**Kryterium ukończenia:** agent poprawnie odpowiada na ≥ 8 z 10 pytań testowych (np. „Jaki jest status projektu X i co ustalono na ostatnim spotkaniu?”), czytając wyłącznie system kontekstu.

### Faza 2: Pierwsze fabryki (tygodnie 4–7)

**2.1. Wybór.** Kandydatów z Fazy 0 oceniamy kryteriami z przewodnika (1 punkt za każde):

| Kandydat | Powtarzalny | Wynik sprawdzalny | Stabilny proces | Wystarczy stała jakość | Niski koszt błędu | Suma |
|---|:-:|:-:|:-:|:-:|:-:|:-:|
| **A. Cotygodniowe aktualizacje projektów** | ✔ | ✔ | ✔ | ✔ | ✔ | 5 |
| **B. Fabryka komponentów design systemu** (spec + CSS + audyt tokenów → PR) | ✔ | ✔✔ (audyt = eval) | ✔ | ✔ | ✔ (przegląd PR) | 5 |
| C. Notatki i zadania ze spotkań → Projekty | ✔ | ~ | ✔ | ✔ | ✔ | 4 |
| D. Triaż feedbacku o produkcie | ✔ | ~ | ~ | ✔ | ✔ | 3–4 |

**Rekomendacja:** zacząć od **A**, bo przy okazji utrzymuje system kontekstu w aktualności, a potem uruchomić **B**, bo ma najlepszy automatyczny eval.

**2.2. Fabryka A, wersja minimalna** (wzór z rozdziału 4.6 przewodnika)
1. Baza **Aktualizacje projektów** z polami Status (Do zrobienia / W toku / Do przeglądu / Zrobione), Projekt →, Tydzień, Wersja promptu → i Ocena.
2. Wyzwalacz: harmonogram w piątek rano tworzy po 1 karcie na każdy aktywny projekt.
3. Agent przechodzi Projekt → Zadania, Spotkania i Dokumenty z ostatnich 7 dni, a potem pisze szkic: postęp, ryzyka, decyzje, następne kroki.
4. **Shadow run (2 tygodnie):** status „Do przeglądu”, DRI zatwierdza albo poprawia, a poprawki są logowane.
5. Produkcja: zatwierdzone aktualizacje trafiają do strony projektu i do zbiorczego podsumowania dla zespołu.

**2.3. Fabryka B, wersja minimalna**
1. Baza **Zlecenia komponentów** (nazwa, wymagania, link do Figmy, status).
2. Agent Claude Code tworzy w repo `styles/components/<nazwa>.css` i `specs/components/<nazwa>.md` według szablonu z `CLAUDE.md`, uruchamia `node scripts/token-audit.js` i otwiera PR.
3. **Twarda bramka:** PR powstaje tylko przy 0 błędach audytu. Merge zawsze wykonuje człowiek.
4. Shadow run: pierwsze 3–5 komponentów jako PR-y w trybie draft, z porównaniem z ręcznym wykonaniem.

### Faza 3: Nadzór i doskonalenie (tygodnie 6–10)

**Cel:** każda zmiana w fabryce jest mierzalna i odwracalna.

| Element | Implementacja |
|---|---|
| **Wersje promptów** | Baza z polami Status (Testowy / Produkcyjny / Wycofany), Etap procesu, Fabryka → i Changelog. Agent używa wersji wskazanej w zadaniu, a jeśli jej nie wskazano, wersji produkcyjnej |
| **Log uruchomień** | Każde uruchomienie zapisuje wejście, wynik, wersję promptu, model, koszt, czas i ocenę człowieka |
| **Evale** | 20–30 przypadków na fabrykę z kryteriami. Trzy rodzaje oceny: regułowa (audyt tokenów, długość, wymagane sekcje), AI-sędzia (kompletność, ton) i człowiek (próbka) |
| **Bramka zmian** | Nowy prompt przechodzi pełny zestaw evali. Wynik nie może być niższy od produkcyjnego w żadnej kategorii |
| **Przegląd** | 30 minut tygodniowo z właścicielem fabryki: błędy z logu → poprawka promptu → nowy przypadek w evalach |

### Faza 4: Skalowanie (od kwartału 2)

1. **Kolejne fabryki** z backlogu: 1–2 na miesiąc, każda z właścicielem i evalami przed startem produkcyjnym.
2. **Fabryka fabryk:** szablon nowej fabryki z gotowymi bazami (zlecenia, prompty, log, evale), checklistą bezpieczeństwa i strukturą promptu.
3. **Agent-„ogrodnik” kontekstu**, uruchamiany co tydzień. Wyłapuje dokumenty po dacie przeglądu, projekty bez DRI lub bez aktualizacji od ponad 14 dni, osierocone strony i decyzje niezapisane w Projektach. Zgłasza je właścicielom, a sam niczego nie usuwa.
4. **Walidacja AI:** sprawdzanie kompletności specyfikacji i notatek produktowych według szablonu.
5. **Rejestr agentów i fabryk:** właściciel, uprawnienia, wyzwalacz, model, koszt miesięczny i ostatni wynik evali. To odpowiedź na problem z przewodnika: „nie wiem, ilu agentów mamy i do czego mają dostęp”.
6. Rozszerzenie na kolejne zespoły, bez „zarządzania zmianą” — przez pokazanie działających fabryk.

---

## 4. Role

| Rola | Odpowiedzialność | Czas |
|---|---|---|
| **Sponsor** | Priorytet, usuwanie blokad, decyzje o rozszerzeniu | 1 h/tydz. |
| **Architekt kontekstu** | Ontologia, konwencje, uprawnienia, synchronizacje, ogrodnik | 20–30% etatu w Fazie 1, potem ~10% |
| **Właściciel fabryki (DRI)** | Prompty, evale, przegląd logu, wersjonowanie; jeden na fabrykę | 2–4 h/tydz. na fabrykę |
| **Użytkownicy** | Zlecają przez bazę lub własnego agenta, oceniają wyniki (👍/👎 + komentarz) | Minimalny |
| **Recenzent bezpieczeństwa** | Akceptuje uprawnienia nowej fabryki przed produkcją | Przy każdym starcie |

---

## 5. Bezpieczeństwo i zarządzanie

- **Najmniejsze uprawnienia:** każdy agent ma osobną tożsamość i dostaje zapis tylko tam, gdzie jest niezbędny. Na start: odczyt wszystkiego, zapis do jednej bazy.
- **Shadow run jest obowiązkowy** dla każdej fabryki, która wysyła coś na zewnątrz albo zmienia dane w systemach źródłowych.
- **Prompt injection:** treść z zewnątrz (maile, formularze, komentarze) traktujemy jako dane, nie instrukcje. Fabryki czytające takie wejście nie mają uprawnień do wysyłki bez zatwierdzenia przez człowieka.
- **Audyt:** historia zmian w systemie kontekstu oraz log uruchomień. Każda zmiana wprowadzona przez agenta jest przypisana do fabryki i jej wersji promptu.
- **Dane osobowe i spotkania:** zgoda na nagrywanie, retencja transkrypcji (np. 12 miesięcy), spotkania poufne poza wspólną bazą.
- **Niezależność od modelu:** model zapisywany w logu uruchomień, evale uruchamiane przy każdej zmianie modelu, ontologia eksportowalna.
- **Budżet:** miesięczny limit kosztów na fabrykę oraz alert po przekroczeniu 80%.

---

## 6. Metryki sukcesu

| Metryka | Stan wyjściowy (Faza 0) | Cel po pilocie |
|---|---|---|
| Trafność odpowiedzi agenta na 10 pytań testowych o kontekst | zmierzyć | ≥ 8/10 |
| Świeżość kontekstu: % aktywnych projektów z aktualizacją < 7 dni | zmierzyć | ≥ 90% |
| Czas przygotowania cotygodniowej aktualizacji projektu | zmierzyć | −70% |
| % wyników fabryki zaakceptowanych bez poprawek | — | ≥ 70% po 4 tyg. produkcji |
| Wynik evali (fabryka B: audyt tokenów) | — | 100% przejść, 0 błędów |
| Adopcja: liczba osób zlecających fabrykom w tygodniu | 0 | ≥ 60% zespołu |
| Liczba „agentów-sierot” poza rejestrem | zmierzyć | 0 |

---

## 7. Ryzyka i mitygacje

| Ryzyko | Mitygacja |
|---|---|
| Przekombinowana ontologia na starcie | Twardy limit 6 baz w v1. Nowa baza tylko po wskazaniu konkretnego pytania, na które pomoże odpowiedzieć |
| Nikt nie wypełnia struktury | Wymagane pola, szablony oraz agent zapisujący za ludzi (notatki ze spotkań, aktualizacje) |
| Fabryka działa, ale nikt jej nie pilnuje i jakość spada | Właściciel w rejestrze, cotygodniowy przegląd, evale przy każdej zmianie |
| Utrata zaufania po spektakularnym błędzie | Shadow run, stopniowy wolumen, zatwierdzanie przez człowieka przy skutkach zewnętrznych |
| Uzależnienie od dostawcy przestrzeni pracy | Prosta, eksportowalna ontologia i kwartalny test eksportu |
| Koszty tokenów rosną niezauważenie | Koszt w logu uruchomień, budżety i alerty |

---

## 8. Pierwsze 10 dni roboczych

- [ ] **Dzień 1:** Wyznaczyć sponsora, architekta kontekstu i budowniczych fabryk.
- [ ] **Dzień 2:** Warsztat 30 min: lista powtarzalnych zadań z częstotliwością i czasem.
- [ ] **Dzień 3:** Mapa źródeł wiedzy i decyzja o źródłach prawdy (Linear, Granola, Notion).
- [ ] **Dzień 3:** Spisać 10 pytań testowych i zmierzyć stan wyjściowy.
- [ ] **Dzień 4–5:** Utworzyć 6 baz ontologii v1 z relacjami i wymaganymi polami.
- [ ] **Dzień 6:** Grupy uprawnień i konto/integracja agenta (odczyt + zapis do jednej bazy).
- [ ] **Dzień 7:** Sync Granola → Spotkania. Sync Linear → Zadania.
- [ ] **Dzień 8:** Strona „Jak pracować w systemie kontekstu” i wspólne instrukcje dla agentów.
- [ ] **Dzień 9:** Migracja aktywnych projektów (tylko ostatnie 3 miesiące).
- [ ] **Dzień 10:** Ponowny test 10 pytań i decyzja go/no-go dla fabryki A (start shadow run w piątek).

---

## 9. Pytania otwarte

1. Jaki jest zespół pilotażowy (wielkość, funkcja) i czy design system ma być pierwszym poligonem?
2. Czy Notion na pewno ma być systemem kontekstu, czy rozważamy alternatywę lub hybrydę (np. repo + Markdown dla zespołów technicznych)?
3. Gdzie mają działać agenci fabryk: Notion Custom Agents, Claude Managed Agents czy własne środowisko?
4. Jakie są ograniczenia prawne i kadrowe dla danych ze spotkań i danych osobowych?
5. Jaki jest budżet miesięczny na modele w pilocie?
