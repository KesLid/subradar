# SubRadar — SaaS Spend Management, Shadow IT & Renewal Shield dla polskich firm B2B

**SubRadar** to polski odpowiednik globalnych platform klasy **Vendr ($1B+), Vertice ($100M+) i Cledara ($30M+)** — zaprojektowany specjalnie pod realia polskich software house’ów, agencji e-commerce i firm MŚP (15–500 osób).

W USA i UK zarządzanie wydatkami SaaS to jeden z najbardziej rentownych segmentów B2B SaaS, ponieważ firmy średnio tracą **25–34% budżetu IT** na uśpione licencje, ciche auto-odnowienia i dublujące się narzędzia. W Polsce brakuje rodzimej platformy, która dodatkowo rozwiązuje lokalne problemy: **ukryty spread FX (3,5–5%) na kartach PLN**, **brakujące faktury Importu Usług (VAT-UE art. 28b)** przed wysyłką JPK_V7M oraz wymogi **NIS2 / ISO 27001 / RODO** przy offboardingu pracowników.

---

## Kluczowe moduły

1. **Pulpit CFO i Analityka Wydatków**
   - Miesięczny i roczny koszt SaaS przeliczany na PLN wg kursów średnich NBP, koszt na pracownika, struktura wycieku budżetu (nieaktywne licencje, rabaty negocjacyjne, spread FX) oraz 12-miesięczna trajektoria wydatków.
   - Automatyczny **Detektor Dublujących się Kategorii** (np. jednoczesne opłacanie Jira + Linear albo Figma + Adobe CC + Canva).
2. **Rejestr Subskrypcji i Shadow IT**
   - Pełny rejestr CRUD z kontrolą utylizacji licencji (`aktywne/kupione`), szybkim przycinaniem puli seatów, zatwierdzaniem Shadow IT i podziałem na działy.
3. **Tarcza Odnowień i Playbook Negocjacyjny (Renewal Shield)**
   - Sortowanie po **ostatecznym terminie wypowiedzenia (Notice Cutoff)**, a nie po dacie faktury — eliminacja pułapek 30/60-dniowych.
   - Baza rynkowych benchmarków rabatowych (HubSpot, Figma, GitHub, Datadog, AWS, Slack, Atlassian, Notion, Adobe, OpenAI, Vercel, Sentry).
   - **Generator pism negocjacyjnych i wypowiedzeń auto-odnowienia (PL / EN)** z automatycznym podstawieniem NIP, danych firmy i realnej utylizacji licencji.
   - Eksport kalendarza terminów wypowiedzeń w formacie **`.ics` (RFC 5545)**.
4. **Offboarding Kill-Switch i Łowca Licencji Zombie**
   - Wykrywanie byłych i odchodzących pracowników z wciąż aktywnymi płatnymi dostępami.
   - Jedno kliknięcie odbiera wszystkie przypisane licencje, natychmiast przelicza roczne oszczędności w PLN i tworzy niezmienny wpis w rejestrze audytowym.
5. **Skaner Wyciągów Bankowych CSV (mBank, ING, PKO BP, Revolut Business, Wise)**
   - Deterministyczny silnik rozpoznający ponad 30 globalnych i polskich dostawców SaaS z opisów transakcji kartowych.
   - Automatycznie oznacza nieznane narzędzia (**Shadow IT**), filtruje wydatki niesubskrypcyjne (np. paliwo, bilety) i wylicza dokładną stratę na spreadzie FX względem kursu NBP.
6. **Ewidencja VAT-UE / Import Usług i KSeF**
   - Śledzenie kompletności faktur przed terminem JPK_V7M (25. dzień miesiąca), obsługa numerów referencyjnych KSeF oraz eksport **paczki księgowej CSV** chronionej przed CSV Formula Injection.
7. **Bezpieczeństwo, RBAC i Niezmienny Audit Log**
   - Role `ADMIN`, `FINANCE`, `IT_SECURITY`, `VIEWER` egzekwowane po stronie serwera, panel kontroli aktywnych sesji oraz niezmienny dziennik zdarzeń.

---

## Architektura i Bezpieczeństwo (Security-by-Design)

```mermaid
flowchart LR
  UI["React 19 + TypeScript + Tailwind v4"] -->|HTTPS / HttpOnly Cookie + CSRF Header| API["Express 5 + Helmet CSP + Rate Limit"]
  API --> AUTH["scrypt N=16384 + HMAC-SHA256 Sessions + RBAC"]
  API --> VAL["Zod Schema Validation + NIP Mod-11"]
  API --> ENG["CSV Shadow IT Engine · Benchmarks · ICS · Safe CSV Export"]
  API --> DB["Node Native SQLite (WAL + Foreign Keys + org_id Isolation)"]
```

Szczegółowy opis wdrożonych zabezpieczeń (ochrona przed IDOR, CSRF, Brute-Force, CSV Formula Injection, CRLF Injection i wyciekiem sekretów) znajduje się w pliku [SECURITY.md](./SECURITY.md).

---

## Szybkie uruchomienie lokalne

Wymagania: **Node.js 22+** (natywny moduł `node:sqlite` — brak zewnętrznej bazy i kompilacji C++).

```bash
# 1. Instalacja zależności (backend + frontend)
npm run install:all

# 2. Budowa aplikacji
npm run build

# 3. Uruchomienie produkcyjne (API + UI na jednym porcie http://localhost:4000)
npm run start
```

Tryb deweloperski (osobno API i Vite HMR):
```bash
npm run dev:server   # http://localhost:4000
npm run dev:client   # http://localhost:5173 (proxy /api -> 4000)
```

### Konta Demo (TechForge Sp. z o.o., NIP `526-104-08-28`)
Na stronie głównej możesz wejść jednym kliknięciem lub zalogować się danymi:
- **CFO / Admin:** `cfo@techforge.pl` / `DemoSubRadar2026!`
- **Księgowość (Finance):** `ksiegowosc@techforge.pl` / `FinanseSubRadar2026!`
- **IT Security:** `it@techforge.pl` / `SecuritySubRadar2026!`

---

## Wdrożenie Docker

```bash
cp .env.example .env
# Ustaw silny SESSION_SECRET (np. openssl rand -hex 32)
docker compose up --build -d
```

Aplikacja uruchamia się jako użytkownik bez uprawnień root (`subradar`) z aktywnym `HEALTHCHECK` i flagą `no-new-privileges:true`.

---

## Testy automatyczne i audyt bezpieczeństwa

```bash
# Testy jednostkowe, kryptograficzne, IDOR, CSRF, RBAC, Brute-Force i E2E API
npm test

# Audyt zależności produkcyjnych
npm --prefix server audit --omit=dev
npm --prefix client audit --omit=dev
```

---

## Model biznesowy (Monetyzacja w Polsce)

- **Starter (690 PLN netto/mc):** firmy do 35 osób, do 40 subskrypcji, skaner CSV i paczka VAT-UE.
- **Growth (1 890 PLN netto/mc):** firmy 35–150 osób, Offboarding Kill-Switch, Playbooki negocjacyjne i RBAC.
- **Enterprise (4 900 PLN netto/mc):** grupy kapitałowe (wiele NIP), dedykowane negocjacje kontraktów, wdrożenie Private Cloud / On-Premise.
- **Gwarancja 2x ROI:** typowa firma 60-osobowa odzyskuje 80 000 – 160 000 PLN rocznie w pierwszych 60 dniach.

## Licencja

MIT — szczegóły w pliku [LICENSE](./LICENSE).
