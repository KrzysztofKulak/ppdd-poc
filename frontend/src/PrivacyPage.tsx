import type { ReactNode } from 'react'
import { practice } from './practice.ts'

const { privacy } = practice

const PURPOSES = [
  ['Umówienie, zmiana, odwołanie i przypomnienie o wizycie, ustalenie tożsamości', 'art. 6 ust. 1 lit. c i art. 9 ust. 2 lit. h RODO w zw. z art. 24 i 25 ustawy o prawach pacjenta i Rzeczniku Praw Pacjenta'],
  ['Udzielanie świadczeń: konsultacje, diagnoza i terapia', 'art. 6 ust. 1 lit. c i art. 9 ust. 2 lit. h RODO w zw. z art. 3 ust. 1 ustawy o działalności leczniczej'],
  ['Prowadzenie i przechowywanie dokumentacji medycznej', 'art. 6 ust. 1 lit. c i art. 9 ust. 2 lit. h RODO w zw. z art. 24–29 ustawy o prawach pacjenta i Rzeczniku Praw Pacjenta'],
  ['Realizacja praw pacjenta, np. odnotowanie osób upoważnionych do informacji i dokumentacji', 'art. 6 ust. 1 lit. c i art. 9 ust. 2 lit. h RODO w zw. z art. 9 i 26 ustawy o prawach pacjenta i Rzeczniku Praw Pacjenta'],
  ['Rozliczenie wizyt, rachunkowość i podatki', 'art. 6 ust. 1 lit. b i c RODO; w zakresie danych o zdrowiu art. 9 ust. 2 lit. h RODO'],
  ['Ustalenie, dochodzenie lub obrona roszczeń', 'art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes: ochrona praw Poradni) i art. 9 ust. 2 lit. f RODO'],
]

const RETENTION = [
  ['Dokumentacja medyczna', '20 lat od końca roku, w którym dokonano ostatniego wpisu'],
  ['Dokumentacja dziecka do ukończenia 2. roku życia', '22 lata'],
  ['Dokumentacja w razie zgonu wskutek uszkodzenia ciała lub zatrucia', '30 lat od końca roku, w którym nastąpił zgon'],
  ['Dane rozliczeniowe', 'przez okres wymagany przepisami podatkowymi i rachunkowymi'],
  ['Dane rezerwacji niewchodzące do dokumentacji medycznej', privacy.bookingRetention],
  ['Dane potrzebne do roszczeń', 'do upływu terminów przedawnienia lub zakończenia postępowania'],
]

function Table({ head, rows }: { head: [string, string]; rows: string[][] }) {
  return (
    <table>
      <thead>
        <tr>{head.map((cell) => <th key={cell} scope="col">{cell}</th>)}</tr>
      </thead>
      <tbody>
        {rows.map(([name, value]) => (
          <tr key={name}>
            <th scope="row">{name}</th>
            <td>{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section>
      <h2>{title}</h2>
      {children}
    </section>
  )
}

/** When the wording here changes, also change `privacy.version` in config/practice.json. */
export function PrivacyPage() {
  return (
    <div className="page narrow legal">
      <h1>Klauzula informacyjna dla pacjentów</h1>
      <p className="lead">Jak przetwarzamy dane osobowe. Wersja z {privacy.version}.</p>

      <Section title="1. Administrator danych">
        <p>
          Administratorem Pani/Pana danych osobowych jest {privacy.controller}, dalej „Poradnia”. Kontakt:{' '}
          {privacy.contact} lub listownie na adres siedziby.
        </p>
      </Section>

      <Section title="2. Inspektor ochrony danych">
        <p>W sprawach dotyczących danych osobowych można kontaktować się z inspektorem ochrony danych: {privacy.dataProtectionOfficer}.</p>
      </Section>

      <Section title="3. Cele i podstawy prawne">
        <Table head={['Cel', 'Podstawa prawna']} rows={PURPOSES} />
      </Section>

      <Section title="4. Odbiorcy danych">
        <p>Dane mogą otrzymać wyłącznie w niezbędnym zakresie:</p>
        <ul>
          <li>podmioty uprawnione na podstawie przepisów, w tym organy publiczne i system e-zdrowia (P1)</li>
          <li>inne podmioty lecznicze, jeżeli jest to potrzebne do diagnostyki lub ciągłości leczenia</li>
          <li>dostawcy usług działający na zlecenie Poradni, np. hostingu, poczty e-mail, wideorozmów (Google Meet) i księgowości</li>
          <li>osoby upoważnione przez pacjenta</li>
        </ul>
      </Section>

      <Section title="5. Okres przechowywania">
        <Table head={['Rodzaj danych', 'Okres']} rows={RETENTION} />
      </Section>

      <Section title="6. Prawa pacjenta">
        <p>Przysługuje Pani/Panu prawo do:</p>
        <ul>
          <li>dostępu do danych i otrzymania ich kopii</li>
          <li>sprostowania i uzupełnienia danych</li>
          <li>ograniczenia przetwarzania</li>
          <li>usunięcia danych w przypadkach określonych w RODO; prawo to nie obejmuje dokumentacji medycznej, którą Poradnia musi przechowywać</li>
          <li>przenoszenia danych przetwarzanych automatycznie na podstawie umowy lub zgody</li>
          <li>sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie, z przyczyn związanych z Pani/Pana szczególną sytuacją</li>
          <li>cofnięcia zgody w dowolnym momencie, jeżeli została udzielona; nie wpływa to na zgodność z prawem wcześniejszego przetwarzania</li>
        </ul>
        <p>
          Może Pani/Pan także wnieść skargę do Prezesa Urzędu Ochrony Danych Osobowych, ul. Stanisława Moniuszki 1A,
          00-014 Warszawa.
        </p>
      </Section>

      <Section title="7. Czy trzeba podać dane">
        <p>
          Podanie danych jest dobrowolne, ale imię i nazwisko, e-mail i telefon są niezbędne do umówienia wizyty.
          Wiadomość jest nieobowiązkowa. Zakres danych w dokumentacji medycznej wynika z przepisów; ich brak może
          uniemożliwić udzielenie świadczenia.
        </p>
      </Section>

      <Section title="8. Przekazywanie poza EOG i decyzje automatyczne">
        <p>{privacy.transfers}</p>
        <p>Poradnia nie podejmuje decyzji opartych wyłącznie na zautomatyzowanym przetwarzaniu, w tym profilowaniu.</p>
      </Section>
    </div>
  )
}
