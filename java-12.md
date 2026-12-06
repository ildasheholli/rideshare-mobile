# RideShare — Java 12

## Çfarë u forcua
Veprimi `pranoKerkesen` kontrollon formatin e ID-së dhe kufirin e PostgreSQL `BIGINT` para se të kërkojë sesionin ose të prekë databazën. Serveri përdor identitetin dhe rolin nga sesioni; funksioni në databazë pranon vetëm kërkesën e udhëtimit ku `shofer_id` përputhet me shoferin e sesionit.

`prano_udhetim_kerkesen` bllokon rreshtin e kërkesës dhe udhëtimit, kontrollon statusin dhe kapacitetin, pastaj ul vendet dhe ndryshon statusin në të njëjtin funksion/transaksion. Përditësimi i vendeve ka edhe kushtin `vende > 0`; kërkesa e dytë për vendin e fundit merr `no_seats`. Përsëritja e ID-së së pranuar kthen `already_accepted` pa ulur përsëri vendet. Njoftimi i Java 11 mbetet në po atë transaksion.

## Migrimi
`schema-java12.sql` u aplikua në Neon pasi `schema-java11.sql`. Migrimi shton kontrollin `vende >= 0` vetëm nëse nuk ekziston tashmë një kufizim i tillë; databaza kishte tashmë një kontroll ekuivalent.

## Provat
- `npm run lint` dhe `npm run build` kaluan pas ndryshimit.
- **Pranim dhe përsëritje:** me udhëtim fiktiv me 2 vende, funksioni ktheu `accepted` dhe 1 vend; e njëjta ID u përgjigj `already_accepted`, vendet mbetën 1 dhe u krijua vetëm 1 njoftim.
- **Pronësia:** thirrja me ID-në e shoferit tjetër ktheu `missing`; kërkesa u pranua vetëm nga pronari.
- **Vendi i fundit:** nisa njëkohësisht dy thirrje për dy kërkesa të ndryshme dhe 1 vend. Përgjigjet ishin `accepted` dhe `no_seats`; gjendja përfundimtare ishte 0 vende, 1 kërkesë e pranuar dhe 1 njoftim.
- **Kufizimi:** provoja për të vendosur `vende = -1` dështoi dhe vlera e udhëtimit mbeti e pandryshuar.
- Të gjitha profilet, udhëtimet dhe kërkesat fiktive u fshinë. Këto ishin prova reale të funksionit në Neon, jo dy sesione të kyçura përmes aplikacionit.
- ID-ja e pavlefshme u verifikua në kod që refuzohet para sesionit/databazës. Rrjedha e plotë e GitHub OAuth nuk u provua, sepse mjedisi lokal nuk ka çelësa OAuth të konfiguruar.

## Prova shtesë në aplikacion
1. **Pranim i vlefshëm:** krijo udhëtim fiktiv me 2 vende dhe kërkesë në pritje; pranoje, rilexoje, pastaj provo përsëritjen e po asaj ID-je. Pranimi i dytë duhet të kthejë `already_accepted` pa ulje tjetër.
2. **Veprim i palejuar:** provo ID të pavlefshme, sesion udhëtari dhe shofer jo-pronar; secili duhet të dështojë pa ndryshuar statusin ose vendet.
3. **Vendi i fundit:** krijo 1 vend dhe dy kërkesa të ndryshme; nis dy pranime njëkohësisht. Pas leximit nga serveri duhet të ketë 1 kërkesë të pranuar dhe 0 vende.

Prova e garës në databazë kaloi; mbetet ta demonstrosh rrjedhën nga dy sesione reale në aplikacion. Përdor vetëm të dhëna fiktive dhe mos publiko cookies, tokens, `DATABASE_URL` ose të dhëna personale.
