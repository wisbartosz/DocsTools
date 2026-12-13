<p align="center"><img src="assets/logo.svg" width="160" alt="Żabka w birecie absolwenta"></p>

# Przybornik dyplomowanej Żabki

[English version](README.en.md)

Dodatek do Google Docs, który pomaga pisać pracę dyplomową: odpowiada na pytania na podstawie
Twoich źródeł i sprawdza pracę z wymaganiami uczelni. Siedzi w panelu bocznym dokumentu, a w menu
nazywa się po prostu **PDZ**.

Działa na zwykłym, darmowym koncie Google. Do funkcji AI wystarczy darmowy klucz Gemini z Google
AI Studio – nie trzeba płacić za Gemini ani mieć Google Workspace.

**Przybornik nie pisze pracy za Ciebie i niczego w niej nie zmienia sam z siebie.** Pokazuje miejsca
do poprawy; poprawkę wprowadza dopiero wtedy, gdy klikniesz „Popraw”.

Aktualna wersja: **1.2.0** · [historia zmian](https://github.com/wisbartosz/DocsTools/releases)

<p align="center"><img src="docs/zrzuty/sprawdz.png" width="760" alt="Dokument z pracą i panel Przybornika po „Sprawdź całą pracę”"></p>

## Jak zacząć

### Nowy dokument z Przybornikiem

Otwórz ten link i kliknij „Utwórz kopię”:

https://docs.google.com/document/d/18DZXa969W9EE75X6z7C3ZNG1ieOqRtMOaDvdnFVoKc4/copy

Kopia ląduje na Twoim Dysku i ma już w sobie Przybornik.
Nic nie trzeba instalować na komputerze.

### Masz już dokument z pracą

Otwórz Instalator PDZ, wklej link do swojego dokumentu i kliknij „Zainstaluj”:

https://script.google.com/macros/s/AKfycbw46Frsvuuh_VpBv5G1iSk2KE_flxFaJ6ZClwq51BneFK9qAsxVmA8LBXYlfBNSNcfT/exec

Przy pierwszym użyciu instalator poprosi o włączenie „Google Apps Script API” na Twoim koncie
(https://script.google.com/home/usersettings). To jeden przełącznik, ustawiany raz.
Na kontach firmowych i uczelnianych administrator może blokować takie skrypty.

### Pierwsze uruchomienie

1. PDZ → Otwórz Przybornik dyplomowanej Żabki.
2. Google zapyta o zgodę i ostrzeże, że aplikacja nie jest zweryfikowana – to Twój własny skrypt.
   Wybierz Zaawansowane → Przejdź do… i zezwól.
3. W ustawieniach (⚙ w prawym górnym rogu panelu) wklej link do folderu ze źródłami na Dysku
   (może to być ten sam folder, którego używasz w NotebookLM).
4. Wklej klucz z https://aistudio.google.com/apikey, wybierz model i kliknij „Sprawdź” przy „Połączenie”.
5. W zakładce Źródła kliknij „Przetwórz źródła”.

Do czasu ukończenia tych kroków zakładka Asystent pokazuje je po kolei z przyciskiem do następnego.

Przetworzone teksty trafiają do podfolderu `PDZ – dane` w folderze ze źródłami (sam podfolder nie
jest źródłem). Gdy folder ze źródłami jest tylko do odczytu (np. udostępniony przez promotora),
`PDZ – dane` powstaje w głównym folderze Twojego Dysku. Zmieniony plik źródłowy zostanie
przetworzony ponownie, a tekst usuniętego trafi do kosza.

<p align="center"><img src="docs/zrzuty/asystent.png" width="280" alt="Asystent przed pierwszym użyciem: folder ze źródłami, przetwarzanie, klucz Gemini"></p>

### Aktualizacje

Przybornik sam sprawdza, czy jest nowsza wersja. Gdy jest, na górze panelu pojawia się pasek
„Jest nowa wersja” z przyciskiem „Zaktualizuj”, który otwiera instalator. Praca, ustawienia
i przetworzone źródła zostają. Gdyby nowa wersja sprawiała kłopoty, w Ustawieniach (karta Panel,
„Wersja”) jest link do instalatora z przyciskiem „Przywróć poprzednią wersję”. Po aktualizacji
odśwież dokument.

## Co potrafi

### Asystent ze źródłami

- **Pytania do źródeł.** Odpowiedź powstaje wyłącznie na podstawie zaznaczonych źródeł, z dosłownym
  cytatem i stroną (gdy ją znamy) przy każdym źródle. Przybornik sam sprawdza, czy cytat naprawdę
  jest w tekście; gdy w źródłach nie ma odpowiedzi, mówi to wprost. Rozmowa działa jak czat,
  a „Kopiuj z przypisami” kopiuje odpowiedź z listą źródeł.
- **Historia rozmów.** Rozmowy zostają po zamknięciu panelu i są też w oknie „Powiększ”. Lista
  „Rozmowy” pokazuje do 30 ostatnich z datą; starsze trafiają do prywatnego archiwum na Twoim Dysku
  i można do nich wrócić. Rozmowy widzisz tylko Ty; usuniesz je z listy albo w Ustawieniach.
- **Szukanie w źródłach.** Tryb „Szukaj” w przełączniku nad polem pytania. Szukanie działa
  bez AI: słowa w dowolnej formie („próba” znajdzie „próby”), a „w cudzysłowie” – dokładnie to
  wyrażenie. Wyniki pokazują fragment i stronę, a „Pokaż w źródle” otwiera podgląd na tej stronie.
  Po wyszukaniu można w tej samej rozmowie zapytać asystenta o znalezione fragmenty.
- **Rozmowa z Gemini bez źródeł.** Tryb „Gemini”: zwykły czat, np. o styl zaznaczonego fragmentu
  albo wyjaśnienie pojęcia. Odpowiedzi są wyraźnie oznaczone „bez źródeł” i nie mają przypisów;
  Gemini widzi wcześniejszą część rozmowy i niczego nie zmienia w pracy (tekst kopiujesz sam).
- **Podgląd źródła.** „Pokaż w źródle” przy cytacie otwiera plik PDF od razu na stronie z cytatem
  i podświetla go. Przy innych plikach (Word, Dokumenty Google) pokazuje tekst źródła
  z podświetlonym cytatem.
- **Pytanie o fragment pracy.** Zaznacz akapit i kliknij „Zaznaczony fragment” w polu pytania.
  Bez pytania asystent pokaże, co z fragmentu potwierdzają źródła, czego w nich nie ma i co im
  przeczy. Fragmentu nie przepisuje.
- **Źródła w wielu formatach:** PDF (także skany), Word, ODT, RTF, Dokumenty Google i pliki tekstowe.
  Tekst jest porządkowany (komentarze Worda, wykropkowania, powtarzające się stopki), a numery
  stron ze stopek zostają jako znaczniki do cytatów.

<p align="center"><img src="docs/zrzuty/asystent-odpowiedz.png" width="280" alt="Asystent: odpowiedź na pytanie o źródła z dosłownymi cytatami, nazwą pliku i stroną"></p>

### Sprawdzanie pracy (zakładka „Sprawdź”)

„Sprawdź całą pracę” uruchamia wszystkie moduły i pokazuje przegląd: ile jest do poprawy, ile do
przejrzenia. Kliknięcie uwagi pokazuje miejsce w dokumencie.

| Moduł | Co sprawdza | Poprawka |
|---|---|---|
| Struktura pracy | spis treści, poziomy i numeracja rozdziałów, wymagane części i ich kolejność, słowa kluczowe, długość streszczenia i celu pracy, liczba stron | numeracja rozdziałów, tytuł zapisany zwykłym tekstem → nagłówek |
| Cel i wnioski | cele, pytania badawcze i hipotezy ze Wstępu wobec wniosków z Zakończenia, wnioski spoza celów, tytuł wobec celu głównego; porównuje Gemini na Twoje polecenie (dostaje tekst Wstępu, Zakończenia i jedną linię tytułu – „Sprawdź całą pracę” tego nie wysyła), a Przybornik sprawdza, czy każdy cytat jest w pracy | tylko wskazania, bez propozycji treści |
| Bibliografia i przypisy | przypisy harwardzkie bez pozycji i pozycje bez przypisu, kolejność alfabetyczna, zapis pozycji i przypisów, starsze pozycje i Wikipedia, cytaty bez przypisu | zapis przypisów, sortowanie bibliografii |
| Podobieństwo do źródeł | fragmenty przepisane ze źródeł bez cudzysłowu (domyślnie od 12 słów z rzędu) i bliskie parafrazy; porównanie bez AI, tylko z Twoimi źródłami – to nie jest system antyplagiatowy uczelni | tylko wskazania, „Pokaż w źródle” otwiera podgląd |
| Tabele, ryciny i załączniki | podpisy i ich miejsce, źródła pod tabelami, numeracja, odwołania w tekście, spis tabel i rycin | przenumerowanie z podglądem, podpis nad tabelą, spis z linkami |
| Styl | forma osobowa, liczby cyfrą czy słownie, czasy we Wstępie i Zakończeniu, zapowiedzi w streszczeniu | tylko wskazania |
| Uwagi redakcyjne | kolokwializmy, zdania od progu z Wymagań (domyślnie 40 słów), powtórzenia tego samego słowa blisko siebie | tylko wskazania |
| Skróty | skrótowce spoza wykazu skrótów, nieużyte pozycje wykazu, kolejność wykazu, rozwinięcie przy pierwszym użyciu | tylko wskazania |
| Polska typografia | pojedyncze litery na końcu wiersza, cudzysłowy „…”, półpauzy, wielokropek, zbędne spacje | pojedynczo albo „Popraw wszystkie” |
| Formatowanie | czcionka, rozmiar, interlinia, wyrównanie, wcięcie, marginesy, A4, tytuły rozdziałów, podpisy, rozdział od nowej strony | formatowanie i wielkość liter w tytułach; „Ustaw wymagane formatowanie” poprawia wszystko naraz i ustawia style dokumentu, żeby nowy tekst miał od razu właściwą czcionkę |

<p align="center"><img src="docs/zrzuty/modul.png" width="280" alt="Moduł Bibliografia i przypisy z grupami uwag"></p>

Uwagi „do przejrzenia”, które są w porządku, możesz **ukryć** (pojedynczo albo całą grupę). Ukryta
uwaga wraca sama, gdy zmienisz tekst akapitu, a „Przywróć wszystkie ukryte” cofa wszystko.
**Strona tytułowa** od uczelni jest pomijana – wszystko przed pierwszym podziałem strony, chyba że
wcześniej zaczyna się już treść (np. nagłówek „Wstęp”). Można to wyłączyć w Wymaganiach.

### Postęp

Karta nad „Sprawdź całą pracę” pokazuje liczbę słów, ile stron brakuje do minimum
z Wymagań i przyrost od ostatniego otwarcia. Po kliknięciu: słowa w każdej części pracy, wykres
z ostatnich 30 dni i etapy (progi słów, połowa i całe minimum stron, wszystkie wymagane części,
bibliografia i cała praca bez uwag do poprawy). Przy nowym etapie panel pokazuje krótkie
gratulacje – można je wyłączyć w ustawieniach. Historię (data i liczba słów, do 120 dni)
Przybornik zapisuje w dokumencie, kiedy otwierasz panel, więc widzą ją wszyscy, którzy otwierają
dokument z Przybornikiem; w ustawieniach można ją wyczyścić.

<p align="center"><img src="docs/zrzuty/postep.png" width="280" alt="Widok Postęp: słowa, strony do minimum, części pracy"></p>

### Wymagania uczelni

Domyślne wymagania formatowania i struktury pochodzą z regulaminu i poradnika uczelni, dla której
powstał Przybornik. Jeśli piszesz gdzie indziej, zmień je na ekranie „Wymagania uczelni” albo
kliknij „Wczytaj wymagania ze źródeł” – Gemini wypełni je z regulaminu wśród Twoich źródeł, a Ty sprawdzasz
wynik przed zapisem. Wymagania zapisują się w dokumencie, więc każda praca może mieć własne.

<p align="center"><img src="docs/zrzuty/wymagania.png" width="280" alt="Wymagania uczelni – wymagane części pracy"></p>

### Wygoda

- **„Powiększ”** w stopce otwiera Przybornik w dużym, pływającym oknie – wygodniejszym od wąskiego panelu.
- **Polski i angielski interfejs**, wybierany według konta Google albo w ustawieniach.
- **„Napisz do autora”** w stopce wysyła wiadomość prosto do autora, bez konta na GitHubie.

<p align="center"><img src="docs/zrzuty/okno.png" width="760" alt="Okno „Powiększ”: lista modułów i uwagi redakcyjne obok siebie"></p>

## Dobrze wiedzieć

**Darmowy Gemini bywa przeciążony**, zwłaszcza wieczorem i przy najnowszych modelach Flash.
Przybornik wtedy sam próbuje modeli zapasowych i pisze o tym przy odpowiedzi; gdy przeciążone są
wszystkie, spróbuj za kilka minut. Wybieraj modele z grupy „Polecane”. Płatny plan w AI Studio
z limitem wydatków to grosze za pytanie i zwykle mniej przeciążeń.

**Dane a darmowy plan.** Na darmowym planie Google może wykorzystywać wysłane treści do ulepszania
usług. Przybornik przypomina o tym przy pierwszym użyciu AI i wysyła tylko to, czego potrzebuje
dana funkcja. Nie wysyłaj danych poufnych.

**Bez AI albo bez tekstu pracy.** W ustawieniach, w karcie „Funkcje AI”, możesz wyłączyć wszystkie
funkcje AI – zostają kontrole w „Sprawdź” i wyszukiwanie w źródłach (tryb „Szukaj”), a Przybornik
nic nie wysyła do Gemini. Możesz też wyłączyć samo wysyłanie tekstu pracy: wtedy asystent nie
dołącza zaznaczonego fragmentu, a „Cel i wnioski” się nie uruchamia. Ustawienie dotyczy Ciebie
w danym dokumencie – inne osoby z dostępem mają własne.

**Numery stron** w cytatach są znane tylko wtedy, gdy plik miał powtarzające się stopki z numerami.
W pozostałych przypadkach (np. Word) odwołanie wskazuje plik i rozdział.

**Klucz Gemini** zapisuje się w ustawieniach Twojego konta Google, nie w dokumencie – inne osoby
z dostępem do dokumentu go nie zobaczą.

### Uprawnienia

| Uprawnienie | Do czego jest potrzebne |
|---|---|
| `documents.currentonly` | praca tylko z bieżącym dokumentem |
| `drive.readonly` | czytanie plików z folderu źródeł |
| `drive.file` | zapisywanie własnych plików dodatku (teksty źródeł); nie daje dostępu do innych plików |
| `script.external_request` | połączenie z Gemini, pobieranie tekstu z Dysku, sprawdzanie nowej wersji na GitHubie (raz dziennie) i wysyłanie wiadomości „Napisz do autora” |
| `script.container.ui` | menu i panel boczny |

## Pomysły i zgłoszenia

Masz pomysł albo coś nie działa? Kliknij „Napisz do autora” w stopce panelu albo załóż zgłoszenie
na GitHubie: https://github.com/wisbartosz/DocsTools/issues

## Dla programistów

Kod leży w `src` (Apps Script V8, pliki celowo płasko) i jest przypięty do dokumentu – każdy
dokument ma własną kopię.

**Wgranie do dokumentu.** `clasp push -f` z plikiem `.clasp.json` (wzór w `.clasp.json.example`;
identyfikator skryptu: Rozszerzenia → Apps Script → Ustawienia projektu). Wymaga włączonego
„Google Apps Script API” na https://script.google.com/home/usersettings. Gdy clasp jest zablokowany
(konta firmowe): w edytorze skryptów odtwórz każdy plik z `src` pod tą samą nazwą bez końcówki
i podmień `appsscript.json` (Ustawienia projektu → „Pokaż plik manifestu”). Nie poprawiaj kodu
w edytorze – następne wgranie nadpisze zmiany.

**Czego nie widać od razu w kodzie:**

- Każdy napis widoczny dla użytkownika jest w `Messages.js` w obu językach (`t_('klucz')`,
  w panelu `t('klucz')`).
- `Client*.html` to czysty JavaScript bez znaczników. `Sidebar.html` wstawia je dosłownie do jednego
  `<script>` przez `includeScript_`, w swojej kolejności – nowy plik trzeba tam dopisać.
- Moduły biorą źródła z `getReadySources_()`, nie bezpośrednio z indeksu.
- PDF-y i Word są konwertowane do Dokumentu Google (z rozpoznawaniem tekstu) i eksportowane do
  tekstu, każde źródło w osobnym wywołaniu (limit Apps Script ~6 minut). Zmiana w czyszczeniu
  tekstu = podbij `TEXT_PIPELINE_VERSION` w `TextClean.js`, a źródła przetworzą się ponownie.

**Instalator** (`installer/`) to osobny skrypt opublikowany jako aplikacja internetowa, działający
w imieniu osoby, która go otwiera. Musi być połączony z własnym projektem Google Cloud z włączonym
Apps Script API. Wersję bierze z `latest.json` na `main`, kod z archiwum wskazanego tam tagu
(tylko `src`), a przed podmianą zapisuje bieżący kod jako wersję „PDZ backup”. Gdy zepsuta wersja
nie otwiera nawet panelu, instalator działa też z parametrem `?scriptId=<identyfikator skryptu>`.

**Usługa uwag** (`feedback/`) działa na koncie autora i wysyła wiadomości mailem na to samo konto.
Własna kopia Przybornika potrzebuje własnej usługi: publikacja (dostęp: każdy, także anonimowo;
uruchamianie: jako ja), raz `sendTestMessage` w edytorze, adres w `FEEDBACK_URL` w `src/Feedback.js`.

## Prywatność i licencja

Co Przybornik zapisuje i co wysyła, opisuje [polityka prywatności](PRIVACY.md).

MIT, szczegóły w pliku [LICENSE](LICENSE).
