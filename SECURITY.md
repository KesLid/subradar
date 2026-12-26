# Polityka i Architektura Bezpieczeństwa SubRadar

SubRadar został zaprojektowany zgodnie z podejściem **Security-by-Design** z myślą o przetwarzaniu wrażliwych danych finansowych i kontraktowych firm B2B.

## Wdrożone mechanizmy ochrony

1. **Uwierzytelnianie i hasła**
   - Hasła haszowane przy użyciu natywnego, odpornego pamięciowo algorytmu `crypto.scrypt` (`N=16384, r=8, p=1`) z indywidualną 32-bajtową kryptograficznie losową solą.
   - Weryfikacja odbywa się w stałym czasie (`crypto.timingSafeEqual`), eliminując ataki typu timing side-channel.
   - Wymuszana polityka złożoności haseł (min. 10 znaków, wielka litera, cyfra).
   - Ochrona przed atakami brute-force: limitowanie prób per IP (`express-rate-limit`) oraz automatyczna blokada konta (`HTTP 423 Locked`) po 5 nieudanych próbach logowania.

2. **Bezpieczeństwo sesji i ochrona CSRF**
   - Tokeny sesji generowane przez CSPRNG (`32 bajty`); w bazie przechowywany jest wyłącznie skrót `HMAC-SHA256` (wyciek pliku bazy nie umożliwia przejęcia aktywnych sesji).
   - Ciasteczka z flagami `HttpOnly`, `SameSite=Lax` oraz `Secure` w środowisku produkcyjnym.
   - Natychmiastowe unieważnianie sesji po wylogowaniu oraz funkcja „Wyloguj wszystkie inne sesje”.
   - Dwupoziomowa ochrona przed CSRF: walidacja nagłówka `Origin` oraz wymóg nagłówka `X-SubRadar-CSRF` dla żądań modyfikujących stan.

3. **Izolacja wielodostępowa (Anti-IDOR) i RBAC**
   - Każde zapytanie SQL filtruje zasoby po `org_id` uwierzytelnionego użytkownika.
   - System ról (`ADMIN`, `FINANCE`, `IT_SECURITY`, `VIEWER`) egzekwowany wyłącznie po stronie serwera.
   - Automatyczne testy integracyjne weryfikują brak możliwości odczytu, modyfikacji ani usunięcia zasobów innej organizacji.

4. **Walidacja danych, nagłówki HTTP i ochrona eksportów**
   - Ścisła walidacja wszystkich żądań przez `Zod` (wersja 4.6.7+, bez znanych podatności DoS).
   - Parametryzowane zapytania SQL w `node:sqlite` (zero konkatenacji SQL).
   - Nagłówki `Helmet`: ścisła polityka `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `frame-ancestors 'none'`, usunięty nagłówek `X-Powered-By`.
   - **Neutralizacja CSV Formula Injection:** każda komórka eksportu księgowego zaczynająca się od `=`, `+`, `-`, `@`, tabulatora lub CR jest bezpiecznie poprzedzana apostrofem.
   - **Neutralizacja CRLF Injection** w generowanych plikach kalendarza `.ics` (RFC 5545).
   - Walidacja polskich numerów NIP z oficjalną sumą kontrolną modulo-11.

5. **Bezpieczeństwo operacyjne i kontenerowe**
   - W trybie `NODE_ENV=production` serwer odmawia uruchomienia, jeśli nie skonfigurowano zmiennej `SESSION_SECRET` o długości min. 32 znaków.
   - Brak sekretów w repozytorium Git (`.env` w `.gitignore`, szablon `.env.example`).
   - Kontener Docker uruchamiany jako nieuprzywilejowany użytkownik `subradar` z flagą `no-new-privileges:true`.

## Zgłaszanie podatności

W przypadku wykrycia luki bezpieczeństwa prosimy o zgłoszenie problemu poprzez prywatne zgłoszenie (GitHub Security Advisories) zamiast otwierania publicznego Issue.
