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
| `prenos.js` | jednokratni prenos klijenata iz stare aplikacije, može da se ukloni |
| `foods.json`, `recipes.json`, `templates.json`, `vezbe.json` | statički podaci: namirnice, recepti, šabloni jelovnika, vežbe |
| `sabloni_uvoz.json`, `sos_uvoz.json` | početni šabloni treninga i česta pitanja |

## Šta nedostaje za rad van Claude okruženja

Aplikacija sada radi kao Claude artifact i oslanja se na `window.claude`. Ovo treba zameniti:

1. **Baza.** `claude.use('db')` vraća objekat sa interfejsom nalik Firestore-u:
   `db.collection(c).add()`, `db.collection(c).onSnapshot()`, `db.doc(path).set()`, `.delete()`, `.onSnapshot()`.
   Sav upis ide kroz `saveDoc` i `delDoc`, a čitanje kroz `sub_` (u `index.html`), pa se prevezuje na jednom mestu.
   Kolekcija ima oko 20: `klijenti`, `grupe`, `mealplans`, `recipes`, `foodsx`, `ishtpl`, `ishsmer`, `sabloni`, `dodele`, `trlog`, `izvestaji`, `mere`, `ishlog`, `obroci`, `vezbex`, `smernice`, `blog`, `sos`, `sosmiss`, `settings`.
2. **Prijava i uloge.** `claude.use('user')` daje `me()` i `can('data.write')`. Treba prava prijava sa dve uloge: admin vidi sve, klijent samo svoje podatke. Pravila pristupa moraju da stoje na strani baze, ne samo u pregledaču.
3. **Claude API.** `claude.use('sample')` se poziva iz `ishrana.js` (oko 20 mesta) i iz analize izveštaja. Treba mali server koji prosleđuje pozive i čuva API ključ, da ključ ne bude u pregledaču.
4. **Preuzimanje fajlova.** `claude.use('downloads')` se koristi za izvoz, zamenjuje se običnim preuzimanjem.
5. **Hosting i domen.**

## Podaci koji nisu u repou

Namerno su izostavljeni, jer sadrže lične podatke klijenata:

- `klijenti_uvoz.json`, klijenti i programi preneti iz stare aplikacije
- `qresp.json`, odgovori iz upitnika

Aplikacija radi i bez njih. Pravi podaci se prenose tek kada baza i prijava budu postavljeni.

## Pokretanje lokalno

```
python3 -m http.server 8000
```

Pa otvoriti `http://localhost:8000`. Bez Claude okruženja aplikacija se otvara, ali ispisuje da baza nije dostupna i ništa ne čuva.
