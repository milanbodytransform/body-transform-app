# Body Transform, admin panel i klijentska aplikacija

Web aplikacija za online fitnes mentorstvo. Jedan trener (admin) i oko 300 klijenata.
Koristi se sa telefona i računara, kao web aplikacija koja se može sačuvati na početni ekran, bez app store-a.

## Šta aplikacija radi

- **Admin panel**: klijenti i članarine, programi treninga i šabloni, planovi ishrane, nedeljni izveštaji sa analizom, napredak na treningu, blog, baza čestih pitanja (SOS).
- **Klijentska aplikacija**: trening sa upisom serija, plan ishrane i dnevnik hrane, nedeljni izveštaj, upitnik pri prvom ulasku, šoping lista, blog.

Obe strane su trenutno u istoj stranici (`index.html`), bez razdvajanja po prijavi.

## Tehnički

- Običan HTML, CSS i JavaScript. Nema frameworka, nema build koraka, nema zavisnosti.
- `index.html` učitava ostale `.js` fajlove redom kroz `<script src>`.
- Ukupno oko 900 KB koda. Najveći deo je `ishrana.js` (pravila i sastavljanje jelovnika).

| Fajl | Šta je |
|---|---|
| `index.html` | okvir, navigacija, klijenti, sloj za bazu (`saveDoc`, `delDoc`, `sub_`, `init`) |
| `ishrana.js`, `ish.css` | planovi ishrane: pravila, uklapanje makrosa, pozivi ka Claude-u |
| `treninzi.js` | programi i šabloni treninga |
| `izvestaji.js`, `izpregled.js`, `analiza.js`, `napredak.js` | izveštaji, analiza, napredak |
| `klijentapp.js`, `dnevnik.js`, `cilj.js`, `upitnik.js`, `profil.js` | klijentska strana |
| `blog.js`, `sos.js` | blog i česta pitanja |
| `i18n.js`, `i18n_en.json`, `i18n_en2.json` | engleski prevod klijentske strane |
| `prenos.js` | jednokratni prenos klijenata iz stare aplikacije, može da se ukloni |
| `foods.json`, `recipes.json`, `templates.json`, `vezbe.json` | statički podaci: namirnice, recepti, šabloni jelovnika, vežbe |
| `sabloni_uvoz.json`, `sos_uvoz.json` | početni šabloni treninga i česta pitanja |

## Stanje koda

Ovo je verzija od 22.12.2026. Zamenjuje prvu verziju od 5.12. Kasnije izmene stižu istim putem, kao novi commit.

## Šta nedostaje za rad van Claude okruženja

Aplikacija sada radi kao Claude artifact i oslanja se na `window.claude`. Ovo treba zameniti:

1. **Baza.** `claude.use('db')` vraća objekat sa interfejsom nalik Firestore-u:
   `db.collection(c).add()`, `db.collection(c).onSnapshot()`, `db.doc(path).set()`, `.delete()`, `.onSnapshot()`.
   Sav upis ide kroz `saveDoc` i `delDoc`, a čitanje kroz `sub_` (u `index.html`), pa se prevezuje na jednom mestu.
   `set()` uvek upisuje ceo dokument, nema delimičnih izmena.
   Kolekcije: `klijenti`, `grupe`, `mealplans`, `recipes`, `foodsx`, `ishtpl`, `ishsmer`, `sabloni`, `dodele`, `trlog`, `izvestaji`, `mere`, `ishlog`, `dnevnik`, `obroci`, `vezbex`, `smernice`, `blog`, `sos`, `sosmiss`, `settings`.
2. **Prijava i uloge.** Vidi odeljak „Prijava" ispod.
3. **Claude API.** `claude.use('sample')` se poziva iz `ishrana.js` (oko 20 mesta) i iz analize izveštaja. Treba mali server koji prosleđuje pozive i čuva Anthropic API ključ, da ključ ne bude u pregledaču. Ključ obezbeđuje vlasnik (Milan). Bez ključa aplikacija radi: jelovnike sastavlja sama po pravilima u kodu, a ne radi samo deo gde Claude čita smernice trenera i dorađuje dane.
4. **Preuzimanje fajlova.** `claude.use('downloads')` se koristi za izvoz, zamenjuje se običnim preuzimanjem.
5. **Hosting i domen.**

## Prijava (odluka vlasnika, 22.12.)

Sada prijava ne postoji, admin i klijent su na istoj stranici. Traži se:

- **Klijenti: mejl i jednokratni kod, bez lozinke.** Klijent ukuca mejl, stigne mu kod od šest cifara, ukuca ga i prijavljen je. Uređaj ga pamti dugo (meseci). Nema lozinke ni „zaboravljena lozinka".
- **Admin: mejl i lozinka.** Spisak admina je u `settings/app`, polje `admins` (niz `{mail, at}`), uređuje se u Podešavanjima, kartica „Admini" (`podaci.js`). Prvi na spisku je glavni admin (vlasnik) i ne uklanja se. Kad se doda novi mejl, server mu šalje link da sam postavi lozinku. „Zaboravljena lozinka" radi isto, linkom na mejl. Admin je samo onaj čiji je mejl na tom spisku, proverava se na serveru.
- **Novi klijent:** admin upiše ime i mejl u profil klijenta, aplikacija šalje mejl dobrodošlice sa linkom za prvi ulaz. Pri prvom ulazu klijent dopunjava telefon i Instagram, pa popunjava upitnik (to već postoji u kodu).
- **Postojeći klijenti nemaju mejl u bazi, samo ime i prezime.** U profilu klijenta postoji dugme „Kopiraj link za ulaz" (`pfUlaz` u `profil.js`). Ono upisuje u `klijenti/{id}` polja `inv` (nasumičan token) i `invAt`, i kopira link oblika `<adresa aplikacije>?poziv=<token>`. Trener link šalje klijentu na Telegram. Server treba da: po tokenu nađe klijenta, zatraži mejl, pošalje kod, i posle uspešnog ulaza upiše `authAt` (vreme) i `authMail`, pa obriše `inv`. Token važi dok se ne iskoristi. Adresa aplikacije se upisuje u `APP_URL` u `profil.js`. Ispravke grešaka: „Napravi novi link" upisuje novi `inv`, stari link tada više ne sme da radi. „Poništi ulaz" briše `authAt`, `authMail` i `inv` i upisuje `authOff` (vreme): server tada treba da odjavi taj mejl sa tog profila i da ga više ne pušta, dok se ne iskoristi novi link.
- **Uloge:** admin vidi sve. Klijent čita i piše samo svoje: svoj `klijenti/{id}`, svoje `trlog`, `izvestaji`, `ishlog`, `dnevnik`, `mere`, `obroci`, i čita svoje `dodele` i `mealplans`. Pravila pristupa moraju da stoje na strani baze, ne samo u pregledaču.
- Treba servis za prijavu (bilo koji gotov, na primer Supabase Auth ili Firebase Auth sa email kodom) i servis za slanje mejlova.

U kodu: `user.me()` i `user.can('data.write')` u `init` (u `index.html`) su jedino mesto gde se sada čita ko je prijavljen. Klijentska strana se otvara sa `kaOpen(id)`, admin strana je sve ostalo.

## Dve stvari u podacima koje treba znati

- **Plan ishrane ima stanje.** U `mealplans` polje `st:'n'` znači nacrt, klijent ga ne vidi. Bez tog polja plan je poslat. Polje `dr` čuva neposlate izmene već poslatog plana, klijent i dalje čita gornji nivo dokumenta. Klijentska strana čita planove samo kroz `ishPlansOf()`, koja nacrte preskače. Na strani baze klijentu ne treba dati dokumente sa `st:'n'` niti polje `dr`.
- **Plan se sa klijentom vezuje po imenu** (`clientName`), uz `clientId` kad postoji. Pri prenosu u pravu bazu poželjno je da veza bude samo `clientId`.

## Podaci koji nisu u repou

Namerno su izostavljeni, jer sadrže lične i zdravstvene podatke klijenata (upitnici, mase, izveštaji, uplate):

- sadržaj baze (sve kolekcije gore)
- `klijenti_uvoz.json`, klijenti i programi preneti iz stare aplikacije
- `qresp.json`, odgovori iz upitnika

Izvoz baze se predaje posebno, direktno, kao jedan JSON fajl po kolekciji. Aplikacija radi i bez podataka.

## Izvoz i uvoz podataka

U Podešavanjima, kartica „Podaci" (`podaci.js`). Izvoz čita sve kolekcije sa spiska `PD_COLLS` i pravi jedan JSON fajl: `{app:'body-transform', v:1, at, colls:{kolekcija:[{id, ...polja}]}}`. Uvoz isti fajl upisuje dokument po dokument, `db.doc(kolekcija/id).set(polja)`, pod istim `id`.

Vlasnik će ovim putem sam preneti sve klijente, programe, planove ishrane i izveštaje u novu bazu, čim aplikacija bude postavljena. Da bi to radilo:

- kolekcije i polja ostaju pod istim imenima, a `id` dokumenata se čuva (veze idu po `id`: `dodele.clientId`, `izvestaji.clientId` i tako dalje)
- `db.doc().set()` i jednokratno čitanje kolekcije moraju da rade za prijavljenog admina
- uvoz i izvoz sme samo admin

## Rezervna kopija baze (obavezno)

U bazi će biti svi klijenti, programi, planovi ishrane i izveštaji, pa ne sme da postoji samo jedan primerak. Vlasnik traži:

- automatska kopija cele baze svaki dan, bez ručnog pokretanja
- kopija se čuva van servera na kom je aplikacija (drugi server ili skladište), da preživi kvar tog servera
- čuva se najmanje poslednjih 30 dnevnih kopija
- jednom probati vraćanje iz kopije, da se zna da radi i koliko traje
- vlasniku javiti gde su kopije i kako se vraća stanje

Ako ovo traži jači server ili dodatno skladište, to nije problem: javiti vlasniku koliko košta mesečno, platiće.

Uz to, admin u Podešavanjima ima „Izvezi sve podatke", što je ručna kopija u jednom fajlu. To je dopuna, ne zamena za automatsku kopiju.

## Pokretanje lokalno

```
python3 -m http.server 8000
```

Pa otvoriti `http://localhost:8000`. Bez Claude okruženja aplikacija se otvara, ali ispisuje da baza nije dostupna i ništa ne čuva.
