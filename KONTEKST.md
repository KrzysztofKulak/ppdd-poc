# Kontekst projektu

Streszczenie rozmowy, w której powstał ten projekt: o co prosiliśmy, co ustaliliśmy i co zostało do zrobienia. Stan na 29 grudnia 2026. Uruchamianie, zasady działania i API opisuje [README.md](README.md).

## Co to jest

Prototyp strony z rezerwacją wizyt online dla małej poradni psychologicznej. Pacjent wybiera specjalistę i termin, a specjalista po zalogowaniu potwierdza wizyty i ustawia swoje godziny. Teksty, zdjęcia, ceny i profile specjalistów są zastępcze, częściowo żartobliwe.

## Pierwotne wymagania

**Pacjent**
- Minimalistyczna strona: wybór specjalisty, opis, kalendarz, termin.
- Formularz: imię i nazwisko, e-mail, telefon, opcjonalna wiadomość.
- Termin jest zablokowany na 24 godziny, a po potwierdzeniu na stałe. Płatności mają dojść później.

**Specjalista**
- Po zalogowaniu widzi w kalendarzu tylko inicjały i 4 ostatnie cyfry telefonu pacjenta.
- Dodaje i usuwa dostępność jako regułę tygodniową na N tygodni.
- Potwierdza wizytę w okienku. Obie strony dostają mail z linkiem do Google Meet (na razie atrapa).
- Może sam umówić swojego pacjenta, wpisując inicjały i 4 cyfry, np. `JT 0812`.

**API**
- Nie zwraca i nie pozwala zmieniać danych specjalistów.
- Nie zwraca pełnych danych pacjenta, tylko inicjały i 4 cyfry, i tylko jego specjaliście.

**Maile**
- Pełne dane kontaktowe pacjenta idą wyłącznie w mailu do specjalisty.
- Temat maila zaczyna się od skrótu pacjenta, żeby łatwo było go znaleźć w skrzynce.
- Wysyłka nie musi jeszcze działać. Lokalnie maile widać na http://localhost:3002.

## Ustalenia dotyczące strony

- **Nazwa:** „Poradnia psychologiczna Dzień dobry”, podtytuł „Gabinety online”. W logo jest „Centrum Terapii Dzień Dobry”, ale nazwa na stronie świadomie zostaje obecna.
- **Język:** strona jest po polsku. Kalendarz, formularz, panel specjalisty, maile i stopka zostały po angielsku.
- **Strona główna:** baner z logo i psem śpiącym na fotelu, pod nim Zespół. To jedna strona pod dwoma adresami, `/` i `/zespol`.
- **Strzałka na banerze:** biała linia. Raz drga po 5 sekundach, potem podskakuje tylko po najechaniu.
- **Pozostałe widoki:** Co robimy, Cennik, O terapii zdalnej, rezerwacja. Menu to pływający pasek u góry.
- **Panel specjalisty:** `/specialist`, celowo bez linku na stronie.
- **Co robimy:** trzy kafelki: konsultacja psychologiczna dorosłych (otwarta od razu), konsultacja psychologiczna dzieci i młodzieży, diagnoza psychologiczna. Do każdego przypisanych jest dwóch specjalistów.
- **Tagi w Zespole:** w kolumnie po prawej, na telefonie nad listą, wszystkie w jednym kolorze. Można zaznaczyć kilka naraz i pasują tylko osoby, które mają wszystkie. Kliknięcie tagu przy osobie też włącza filtr.
- **Osoby spoza filtra:** nie znikają, tylko są niżej, za większym odstępem i nagłówkiem.
- **Kolejność tagów:** Dorośli, Dzieci i młodzież, CBT, Uzależnienia, Seksuologia, ADHD, Spektrum Autyzmu, Depresja, Lęk, Zaburzenia osobowości, Samorozwój, Trauma.
- **„Wyczyść filtry”:** pojawia się dopiero, gdy coś jest zaznaczone. Zastąpiło „Wszyscy”.
- **Opisy specjalistów:** dłuższy tekst jest ukryty pod „czytaj więcej”.
- **Wygląd:** ciepły pomarańcz z fotela, kremowe tło, brązowy tekst. Wszędzie szeryfowa Alegreya, pasująca do liter w logo. Bez czcionek bezszeryfowych.
- **Logo:** owalne na banerze, kwadratowe CTDB w pasku i jako ikonka karty. Słońce z logo wschodzi w oknie i zerka zza guzika „Idź na górę”. Pliki SVG są odrysowane z obrazków, więc warto je podmienić na oryginały od grafika.

## Wnioski: bezpieczeństwo danych

- Ukrywanie danych w API dobrze chroni przy kradzieży sesji. Nie chroni, gdy ktoś przejmie urządzenie zalogowane też do poczty. Tu potrzebne są zabezpieczenia Google Workspace: weryfikacja dwuetapowa, blokada ekranu, zdalne wylogowanie.
- Skradziona sesja nadal pozwala potwierdzać wizyty, zmieniać godziny i umawiać pacjentów. Nie ma jeszcze na to limitu.
- Pełne dane leżą niezaszyfrowane w pliku bazy na serwerze. Dostęp do serwera i kopii zapasowych jest równie ważny jak API.
- Rezerwacje są trzymane bezterminowo, także te, które wygasły.
- Gdy dwóch pacjentów ma ten sam skrót, system wybiera tego, kto rezerwował ostatnio. Świadomie odłożone, ale do naprawy przed startem, bo mail może trafić do złej osoby.

## Wnioski: prawo i RODO

To notatki do rozmowy z prawnikiem, nie porada prawna.

- Rezerwację u psychologa trzeba traktować jak dane o zdrowiu, nawet bez wiadomości od pacjenta.
- Najpierw trzeba ustalić dwie rzeczy: czy poradnia jest podmiotem leczniczym oraz kto jest administratorem danych, a kto podmiotem przetwarzającym. Od tego zależy większość pozostałych odpowiedzi.
- **Do wyjaśnienia:** klauzula na stronie (`/klauzula-informacyjna`) powołuje się na przepisy o działalności leczniczej i 20 lat przechowywania dokumentacji. Jeśli poradnia nie jest podmiotem leczniczym, te fragmenty mogą być niewłaściwe.
- W klauzuli trzeba uzupełnić wszystko w nawiasach kwadratowych (`privacy` w `config/practice.json`).
- Inne pytania do prawnika: czy potrzebna jest ocena skutków (DPIA) i czy pełne dane pacjenta mogą iść mailem.
- Orientacyjny koszt pakietu dokumentów dla gabinetu psychologicznego: 600–2000 zł, według cen z ogłoszeń. Najlepiej wybrać taki z konsultacją.
- Większość nowej ustawy o zawodzie psychologa ma obowiązywać od 19 maja 2028 i może dodać obowiązki dotyczące dokumentacji.

## Wnioski: kody SMS i potwierdzanie wizyt

Zbadane, jeszcze niezbudowane.

**Proponowany przebieg**
1. Pacjent wypełnia formularz i dostaje SMS z 6-cyfrowym kodem. Termin jest trzymany 10 minut.
2. Po wpisaniu dobrego kodu rusza obecne 24 godziny i idą maile.
3. Specjalista potwierdza jak dziś, a pacjent dostaje dodatkowo SMS.
4. Dzień przed wizytą idzie przypomnienie z linkiem „Będę” / „Odwołuję”. Bez odpowiedzi wizyta zostaje.

**Ustalenia**
- **Po co:** dziś każdy może wpisać zmyślony numer i zablokować termin na 24 godziny.
- **Dostawca:** proponowany SMSAPI, od ok. 0,17 zł netto za SMS, czyli ok. 60 zł netto na 100 wizyt. Cena pochodzi z porównywarki, więc trzeba ją potwierdzić w [cenniku](https://www.smsapi.pl/cennik).
- **Kod:** generowany u nas, bo [gotowe kody SMSAPI](https://www.smsapi.pl/docs/) są ważne tylko 3 minuty. Ważny 10 minut, jednorazowy, najwyżej 5 prób. Podstawa: [NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b/authenticators/).
- **Ochrona przed nabijaniem kosztów:** na start tylko numery +48, limity na numer i IP, dzienny limit wysyłek.
- **Treść:** neutralna, bez słowa „psycholog” i nazwiska specjalisty, bez polskich znaków. Nadawca ma najwyżej 11 znaków, np. `DzienDobry`.
- **Logowanie specjalistów:** bez SMS-ów, lepsza aplikacja z kodami.
- **Do sprawdzenia:** umowa powierzenia z dostawcą, jak długo trzyma numery i treści, podstawa prawna przypomnień.

## Przed publicznym startem

- [ ] Podmienić teksty, ceny, zdjęcia i profile na prawdziwe, usunąć wulgaryzmy i żarty
- [ ] Usunąć konta testowe `spec1`–`spec4` i utworzyć prawdziwe (`npm run set-account`)
- [ ] Uzupełnić klauzulę informacyjną i sprawdzić ją z prawnikiem
- [ ] Podłączyć wysyłkę maili i prawdziwe linki Google Meet
- [ ] Ustawić automatyczne usuwanie starych rezerwacji
- [ ] Rozwiązać problem pacjentów z tym samym skrótem
- [ ] Dodać limit rezerwacji na konto specjalisty i „wyloguj wszędzie”
- [ ] Zadbać o HTTPS, szyfrowanie bazy i kopii zapasowych
- [ ] Zdecydować, czy przetłumaczyć na polski kalendarz, formularz i maile

Na później: płatności, kody SMS i przypomnienia.
