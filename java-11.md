# RideShare — Java 11

## Çfarë u ndërtua
Përgjigjja e shoferit krijon njoftim për udhëtarin brenda funksionit ekzistues `prano_udhetim_kerkesen`. Përgjigjja dhe njoftimi ruhen në të njëjtin transaksion; kufizimi unik për kërkesën dhe `ON CONFLICT DO NOTHING` ndalojnë kopjet edhe në përsëritje.

Inbox-i personal lexohet nga sesioni, rifreskohet çdo pesë sekonda dhe tregon numrin e palexuar. Historiku mbetet pas leximit; toast-i shfaqet vetëm për ID të re pas ngarkimit fillestar. Hapja e njoftimit shfaq kërkesën e lidhur. Faqja dhe endpoint-i i leximit kontrollojnë që kërkesa dhe njoftimi i përkasin udhëtarit aktual. `read_at` ruhet vetëm pas hapjes së faqes dhe konfirmimit nga serveri; në dështim njoftimi mbetet i palexuar dhe ofrohet riprovim.

## Migrimi
Ekzekuto `schema-java11.sql` në Neon pas `schema-java10.sql`. Ai krijon tabelën dhe indeksin e njoftimeve, pastaj zëvendëson funksionin e pranimit për të ruajtur njoftimin atomikisht. Aplikimi i migrimit në databazën e publikuar duhet bërë para provës me llogari reale.

## Provat që bëra
### Prova 1: Endpoint-et nuk ekspozojnë njoftime pa sesion
- `npm run lint` dhe `npm run build` kaluan.
- Në build-in lokal, `GET /api/njoftimet` pa hyrje ktheu `401`; `PATCH /api/njoftimet` me të dhëna të vlefshme, por pa hyrje, ktheu `401`.
- Hapja e faqes së kërkesës pa sesion shfaqi hyrjen dhe nuk zbuloi të dhënat e kërkesës.

### Prova 2: Pranimi krijon njoftimin dhe nuk krijon kopje
- Rishikova rrjedhën SQL: njoftimi krijohet pas pranimit në të njëjtin funksion/transaksion, marrësi merret nga kërkesa dhe `UNIQUE (kerkesa_id)` parandalon kopjet.
- Nuk ekzekutova migrimin dhe nuk provoja pranimin në Neon, sepse nuk po përdorja sesione reale të shoferit dhe udhëtarit. Kjo provë duhet bërë pas migrimit.

### Prova 3: Hapja dhe rilidhja
- Rrjedha e kodit shënon leximin vetëm pasi faqja e kërkesës së udhëtarit është hapur dhe serveri konfirmon PATCH-in. Dështimi shfaq riprovimin dhe nuk e ndryshon numrin e palexuar.
- Prova me dy llogari, rifreskim, Network → Offline dhe rilidhje mbetet për t'u bërë në shfletues. Ajo duhet të konfirmojë se i njëjti ID nuk shton rekord ose toast të dytë.

## Ku gjendet puna
Skedarët kryesorë: `schema-java11.sql`, `src/app/api/njoftimet/route.ts`, `src/components/Njoftimet.tsx`, `src/app/kerkesa/[id]/page.tsx` dhe `src/app/layout.tsx`.
Repository: https://github.com/ildasheholli/rideshare-mobile

## Ndihma nga AI (Artificial Intelligence – inteligjencë artificiale)
AI ndihmoi me implementimin e transaksionit, inbox-it, kontrollit të pronësisë dhe raportit. Verifikova me ESLint, build të prodhimit dhe prova lokale HTTP pa sesion. Provat me Neon dhe dy llogari reale nuk janë kryer.
