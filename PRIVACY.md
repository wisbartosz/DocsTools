# Polityka prywatności / Privacy policy

[Polski](#polski) · [English](#english)

## Polski

Przybornik dyplomowanej Żabki (PDZ) i Instalator PDZ to narzędzia open source. Autor nie
prowadzi żadnego serwera, nie używa analityki ani reklam i nie zbiera danych poza
wiadomościami, które sam wyślesz przez „Napisz do autora”. Wszystko działa na Twoim koncie
Google.

**Co zapisuje Przybornik i gdzie**

- Klucz API Gemini, wybrany model i ustawienia funkcji AI zapisują się w ustawieniach użytkownika Apps Script
  na Twoim koncie Google. Nie widzi ich autor ani inne osoby z dostępem do dokumentu.
- Link do folderu ze źródłami, ustawienia dokumentu i ostatni wynik porównania
  „Cel i wnioski” zapisują się we właściwościach dokumentu.
- Historia postępu (data i liczba słów z dni, w których otwarto panel, do 120 dni wstecz),
  liczby słów w częściach pracy i daty zdobytych etapów zapisują się we właściwościach
  dokumentu. Widzi je każdy, kto otwiera ten dokument z Przybornikiem. Historię można
  wyczyścić w ustawieniach. Włączenie gratulacji i lista już pokazanych etapów zapisują się
  w ustawieniach użytkownika.
- Rozmowy z Asystentem (pytania, odpowiedzi, wyniki szukania i dołączone fragmenty pracy) zapisują się
  w ustawieniach użytkownika, osobno dla każdego dokumentu – do 30 ostatnich rozmów. Starsze trafiają do
  pliku w folderze `PDZ – archiwum rozmów` na Twoim Dysku. Nie widzi ich autor ani inne osoby
  z dostępem do dokumentu. Zapamiętywanie i archiwum wyłączysz, a zapisane rozmowy usuniesz
  w ustawieniach, w karcie „Rozmowy z Asystentem”.
- Teksty wyciągnięte ze źródeł zapisują się na Twoim Dysku Google, w folderze
  `PDZ – dane` wewnątrz folderu ze źródłami. Gdy folder ze źródłami jest tylko do odczytu,
  `PDZ – dane` powstaje w głównym folderze Twojego Dysku.

**Co jest wysyłane poza Twoje konto Google**

- Gdy korzystasz z funkcji AI (np. asystenta), do Google Gemini API trafiają Twoje
  pytanie, wcześniejsza część rozmowy, dołączony fragment pracy oraz – w trybie „Ze źródłami” –
  teksty zaznaczonych źródeł. Porównanie „Cel i wnioski” wysyła tekst Wstępu (albo rozdziału
  z celem pracy), tekst Zakończenia i jedną linię ze strony tytułowej uznaną za tytuł – panel
  pokazuje ją przed wysłaniem. „Wczytaj wymagania ze źródeł” wysyła fragmenty wszystkich
  przetworzonych źródeł dotyczące formatowania i struktury pracy (najwyżej ok. 60 tys. znaków),
  niezależnie od tego, które źródła są zaznaczone w Asystencie. Zapytanie jest wysyłane Twoim kluczem API, więc
  obowiązują Cię warunki Google dla Gemini API. Na darmowym planie Google może
  wykorzystywać te treści do ulepszania swoich usług. Przybornik przypomina o tym przy
  pierwszym użyciu AI.
- W ustawieniach, w karcie „Funkcje AI”, możesz wyłączyć wszystkie funkcje AI – wtedy
  Przybornik nic nie wysyła do Gemini – albo samo wysyłanie tekstu pracy (zaznaczonego
  fragmentu i „Cel i wnioski”).
- Do autora trafia tylko to, co sam wyślesz przez „Napisz do autora”: treść wiadomości,
  adres e-mail (jeśli go podasz) oraz informacje techniczne: wersja Przybornika, język,
  ustawienia regionalne konta, widok (panel boczny albo okno), wybrany model, przeglądarka, ostatni komunikat błędu i to, czy klucz API oraz folder
  źródeł są ustawione. Jeśli zostawisz zaznaczone „Dołącz ostatnie błędy Przybornika”, dochodzi lista
  do 20 ostatnich błędów pokazana przed wysłaniem: czas, nazwa funkcji, komunikat skrócony do 200 znaków
  (z ukrytymi długimi identyfikatorami, adresami i e-mailami) i miejsce w kodzie. Tę listę Przybornik
  trzyma najwyżej 6 godzin w pamięci podręcznej Apps Script na Twoim koncie. Treść pracy, źródła i klucz API nie są wysyłane. Wiadomość
  przychodzi mailem na konto Google autora i służy tylko do poprawiania Przybornika
  oraz odpowiedzi, jeśli podasz adres.
- Raz dziennie Przybornik pobiera z publicznego repozytorium na GitHubie plik z numerem
  najnowszej wersji. Nie wysyła przy tym żadnych Twoich danych.
- Podgląd źródła („Pokaż w źródle” przy cytacie) wczytuje w Twojej przeglądarce
  bibliotekę pdf.js (Mozilla) z serwera cdnjs.cloudflare.com; Przybornik sprawdza jej
  sumę kontrolną przed uruchomieniem. Plik PDF przeglądarka pobiera wtedy bezpośrednio
  z Twojego Dysku Google (Google Drive API), z dostępem Twojego konta, i tylko fragmenty
  potrzebne do pokazania stron. Plik nie trafia nigdzie indziej.

**Instalator PDZ**

- Działa w Twoim imieniu i tylko wtedy, gdy klikniesz przycisk. Odczytuje i podmienia kod
  Przybornika w Twoim dokumencie albo dodaje Przybornik do wskazanego dokumentu. Przed
  aktualizacją zapisuje kopię poprzedniej wersji w tym samym skrypcie.
- Kod pobiera z publicznego repozytorium na GitHubie. Nie czyta treści Twoich dokumentów
  ani plików na Dysku.

**Uprawnienia** opisuje sekcja „Uprawnienia” w [README](README.md).

**Kontakt:** zgłoszenie w repozytorium https://github.com/wisbartosz/DocsTools/issues

## English

Przybornik dyplomowanej Żabki (PDZ) and the PDZ Installer are open-source tools. The
author runs no server, uses no analytics or ads, and collects no data apart from the
messages you choose to send with "Send feedback". Everything runs in your own Google
account.

**What the toolkit stores and where**

- Your Gemini API key, chosen model and AI feature settings are stored in Apps Script user properties in your
  Google account. Neither the author nor other people with access to the document can
  see them.
- The sources folder link, document settings and the last "Aims and conclusions" result are
  stored in the document properties.
- The progress history (the date and word count from the days the panel was opened, up to
  120 days back), word counts of the thesis parts and the dates of reached milestones are
  stored in the document properties. Anyone who opens the document with the toolkit can see
  them. You can clear the history in the settings. Whether congratulations are on and the
  list of milestones already shown are stored in your user properties.
- Assistant conversations (questions, answers, search results and attached passages of your
  thesis) are stored in your user properties, separately for each document – up to the last 30
  conversations. Older ones go to a file in the `PDZ – archiwum rozmów` folder on your Drive.
  Neither the author nor other people with access to the document can see them. You can turn
  off remembering and the archive, and delete saved conversations, in the settings, in the
  "Assistant conversations" card.
- Text extracted from your sources is saved in your Google Drive, in the `PDZ – dane`
  folder inside your sources folder. When the sources folder is read-only, `PDZ – dane` is
  created in the top folder of your Drive.

**What is sent outside your Google account**

- When you use AI features (such as the assistant), your question, the earlier part of the
  conversation, an attached passage of your thesis and – in the "From sources" mode – the text of
  the selected sources are sent to the Google Gemini API. The "Aims and conclusions" comparison
  sends the text of the Introduction (or the chapter with the aim), the Conclusion and one line
  from the title page taken as the title – the panel shows that line before sending. "Load
  requirements from sources" sends the parts of all processed sources about formatting and
  thesis structure (up to about 60,000 characters), whichever sources are selected in the
  Assistant. Requests
  use your own API key, so Google's Gemini API terms apply to you. On the free tier Google may use this content to improve
  its services. The toolkit reminds you about this the first time you use AI.
- In the settings, in the "AI features" card, you can turn off all AI features – the toolkit
  then sends nothing to Gemini – or only sending your thesis text (the selected passage and
  "Aims and conclusions").
- The author only receives what you send yourself with "Send feedback": your message,
  your email address (if you give one) and technical details: toolkit version, language,
  account locale, view (sidebar or window), chosen model, browser, the last error message, and whether an API key and a sources
  folder are set. If you leave "Attach the toolkit's recent errors" ticked, the list of up to 20 recent
  errors shown before sending is added: time, function name, the message cut to 200 characters (with long
  identifiers, addresses and emails hidden) and the place in the code. The toolkit keeps this list for at
  most 6 hours in the Apps Script cache of your account. Your thesis, sources and API key are never sent. The message arrives by
  email in the author's Google account and is used only to improve the toolkit and to
  reply, if you left an address.
- Once a day the toolkit downloads a file with the latest version number from the public
  GitHub repository. None of your data is sent.
- The source preview ("Show in source" next to a quote) loads the pdf.js library
  (Mozilla) from cdnjs.cloudflare.com in your browser; the toolkit checks its checksum
  before running it. Your browser then downloads the PDF directly from your Google Drive
  (Google Drive API) with your account's access, and only the parts needed to show the
  pages. The file goes nowhere else.

**PDZ Installer**

- It acts on your behalf and only when you click a button. It reads and replaces the
  toolkit code in your document, or adds the toolkit to a document you choose. Before an
  update it saves the previous version in the same script.
- It downloads the code from the public GitHub repository. It does not read the content
  of your documents or Drive files.

**Permissions** are described in the "Permissions" section of the [README](README.en.md).

**Contact:** open an issue at https://github.com/wisbartosz/DocsTools/issues
