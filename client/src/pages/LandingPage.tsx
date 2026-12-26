import { useState } from 'react';
import {
  ShieldCheck,
  Radar,
  CalendarClock,
  UserX,
  FileSpreadsheet,
  Lock,
  Check,
  Building2,
  Coins,
  FileWarning,
  X,
} from 'lucide-react';
import { formatPln } from '../lib/api';

interface LandingPageProps {
  onLaunchDemo: (role?: 'ADMIN' | 'FINANCE' | 'IT_SECURITY') => Promise<void>;
  onOpenAuth: (mode: 'login' | 'register') => void;
  demoLoading: boolean;
  demoError?: string | null;
  onDismissDemoError?: () => void;
}

export function LandingPage({
  onLaunchDemo,
  onOpenAuth,
  demoLoading,
  demoError,
  onDismissDemoError,
}: LandingPageProps) {
  const [employees, setEmployees] = useState(65);
  const [monthlySaasPln, setMonthlySaasPln] = useState(55000);
  const [foreignCardPct, setForeignCardPct] = useState(75);

  const annualSpend = monthlySaasPln * 12;
  const zombieSavings = Math.round(annualSpend * 0.14 + employees * 240);
  const negotiationSavings = Math.round(annualSpend * 0.11);
  const fxSavings = Math.round(annualSpend * (foreignCardPct / 100) * 0.039);
  const totalRecoverable = zombieSavings + negotiationSavings + fxSavings;
  const recommendedPlanCost = employees <= 35 ? 690 * 12 : employees <= 150 ? 1890 * 12 : 4900 * 12;
  const roiMultiple = Math.max(1, Math.round((totalRecoverable / recommendedPlanCost) * 10) / 10);

  return (
    <div className="min-h-screen bg-[#F6F8FA] text-[#0F172A]">
      {/* Navigation bar */}
      <header className="sticky top-0 z-30 border-b border-[#D9E2EC] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#0B3B38] text-white">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-bold tracking-tight text-[#0F172A]">SubRadar</span>
              <span className="ml-2 hidden rounded bg-[#EDF1F5] px-1.5 py-0.5 text-xs font-medium text-[#475569] sm:inline">
                dla polskich firm B2B
              </span>
            </div>
          </div>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#475569] md:flex">
            <a href="#dlaczego" className="hover:text-[#0F172A]">
              Skąd wycieka budżet
            </a>
            <a href="#moduly" className="hover:text-[#0F172A]">
              Funkcje
            </a>
            <a href="#cennik" className="hover:text-[#0F172A]">
              Cennik
            </a>
            <a href="#bezpieczenstwo" className="hover:text-[#0F172A]">
              Bezpieczeństwo
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="rounded-lg border border-[#D9E2EC] bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] hover:bg-[#EDF1F5]"
            >
              Zaloguj się
            </button>
            <button
              type="button"
              disabled={demoLoading}
              onClick={() => onLaunchDemo('ADMIN')}
              className="rounded-lg bg-[#0B4F4A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60"
            >
              {demoLoading ? 'Uruchamianie...' : 'Otwórz demo'}
            </button>
          </div>
        </div>
      </header>

      {demoError && (
        <div className="border-b border-red-200 bg-red-50">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-6 py-2.5 text-xs font-medium text-red-700">
            <span>{demoError}</span>
            {onDismissDemoError && (
              <button
                type="button"
                onClick={onDismissDemoError}
                className="rounded p-0.5 text-red-700 hover:bg-red-100"
                aria-label="Zamknij komunikat błędu"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Hero: asymmetric editorial split with live financial calculator */}
      <section className="border-b border-[#D9E2EC] bg-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-6 py-14 lg:grid-cols-12 lg:py-20">
          <div className="flex flex-col justify-center lg:col-span-7">
            <p className="mb-4 inline-flex w-fit items-center gap-2 rounded-full border border-[#D9E2EC] bg-[#F6F8FA] px-3 py-1 text-xs font-medium text-[#0B4F4A]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Polski odpowiednik Vendr i Cledara — z obsługą VAT-UE, KSeF i kursów NBP
            </p>
            <h1 className="max-w-xl text-3xl font-extrabold tracking-tight text-[#0F172A] sm:text-5xl sm:leading-[1.1]">
              Przestań przepłacać 28% za firmowy SaaS i ciche auto-odnowienia.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#475569] sm:text-lg">
              SubRadar skanuje wyciągi z polskich banków, wykrywa Shadow IT i uśpione licencje po
              byłych pracownikach, pilnuje terminów wypowiedzeń umów oraz przygotowuje paczkę
              faktur Import Usług pod JPK_V7M.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={demoLoading}
                onClick={() => onLaunchDemo('ADMIN')}
                className="rounded-lg bg-[#0B4F4A] px-5 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#0F766E] disabled:opacity-60"
              >
                {demoLoading ? 'Ładowanie środowiska...' : 'Wejdź do demo (TechForge Sp. z o.o.)'}
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="rounded-lg border border-[#D9E2EC] bg-white px-5 py-3 text-sm font-semibold text-[#0F172A] hover:bg-[#F6F8FA]"
              >
                Załóż konto dla swojej firmy
              </button>
            </div>

            <div className="mt-8 grid max-w-lg grid-cols-3 gap-4 border-t border-[#D9E2EC] pt-6">
              <div>
                <div className="font-num text-xl font-bold text-[#0F172A]">15 min</div>
                <div className="mt-0.5 text-xs text-[#475569]">od wgrania CSV do audytu</div>
              </div>
              <div>
                <div className="font-num text-xl font-bold text-[#15803D]">22–34%</div>
                <div className="mt-0.5 text-xs text-[#475569]">średnia redukcja wydatków</div>
              </div>
              <div>
                <div className="font-num text-xl font-bold text-[#0F172A]">0 zł</div>
                <div className="mt-0.5 text-xs text-[#475569]">ukrytych prowizji FX</div>
              </div>
            </div>
          </div>

          {/* Interactive SaaS Bleed Calculator */}
          <div className="lg:col-span-5">
            <div className="rounded-xl border border-[#D9E2EC] bg-[#F6F8FA] p-6">
              <div className="flex items-center justify-between border-b border-[#D9E2EC] pb-4">
                <div>
                  <h2 className="text-base font-bold text-[#0F172A]">
                    Kalkulator wycieku budżetu SaaS
                  </h2>
                  <p className="text-xs text-[#475569]">
                    Oszacuj ile Twoja firma traci rocznie na licencjach i spreadach
                  </p>
                </div>
                <span className="font-num rounded bg-[#0B3B38] px-2.5 py-1 text-xs font-semibold text-white">
                  ROI {roiMultiple}x
                </span>
              </div>

              <div className="mt-5 space-y-5">
                <div>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="font-medium text-[#0F172A]">Liczba pracowników i B2B</span>
                    <span className="font-num font-semibold text-[#0B4F4A]">{employees} os.</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={400}
                    step={5}
                    value={employees}
                    onChange={(e) => setEmployees(Number(e.target.value))}
                    className="subradar-slider w-full"
                    aria-label="Liczba pracowników"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="font-medium text-[#0F172A]">Miesięczne wydatki na SaaS / Chmurę</span>
                    <span className="font-num font-semibold text-[#0B4F4A]">
                      {formatPln(monthlySaasPln)}
                    </span>
                  </div>
                  <input
                    type="range"
                    min={5000}
                    max={250000}
                    step={5000}
                    value={monthlySaasPln}
                    onChange={(e) => setMonthlySaasPln(Number(e.target.value))}
                    className="subradar-slider w-full"
                    aria-label="Miesięczne wydatki SaaS"
                  />
                </div>

                <div>
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="font-medium text-[#0F172A]">
                      Udział płatności USD/EUR kartą PLN
                    </span>
                    <span className="font-num font-semibold text-[#0B4F4A]">{foreignCardPct}%</span>
                  </div>
                  <input
                    type="range"
                    min={10}
                    max={100}
                    step={5}
                    value={foreignCardPct}
                    onChange={(e) => setForeignCardPct(Number(e.target.value))}
                    className="subradar-slider w-full"
                    aria-label="Udział płatności zagranicznych kartą PLN"
                  />
                </div>
              </div>

              <div className="mt-6 rounded-lg border border-[#D9E2EC] bg-white p-4">
                <div className="text-xs font-medium text-[#475569]">
                  Szacowany roczny potencjał oszczędności
                </div>
                <div className="font-num mt-1 text-3xl font-bold text-[#15803D]">
                  {formatPln(totalRecoverable)} / rok
                </div>

                <dl className="mt-4 space-y-2 border-t border-[#EDF1F5] pt-3 text-xs">
                  <div className="flex justify-between">
                    <dt className="text-[#475569]">Licencje zombie i nieużywane konta</dt>
                    <dd className="font-num font-semibold text-[#0F172A]">
                      {formatPln(zombieSavings)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#475569]">Rabaty przy negocjacji odnowień</dt>
                    <dd className="font-num font-semibold text-[#0F172A]">
                      {formatPln(negotiationSavings)}
                    </dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-[#475569]">Ukryty spread walutowy banku (3,9%)</dt>
                    <dd className="font-num font-semibold text-[#C2410C]">
                      {formatPln(fxSavings)}
                    </dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Why Poland specifically */}
      <section id="dlaczego" className="mx-auto max-w-6xl px-6 py-16">
        <div className="max-w-2xl">
          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
            Cztery realne źródła strat w polskich firmach 20–500 osobowych
          </h2>
          <p className="mt-2 text-sm text-[#475569] sm:text-base">
            Zachodnie narzędzia typu Vendr czy Cledara kosztują od 20 000 USD rocznie i nie rozumieją
            polskich realiów VAT-UE, KSeF ani spreadów na kartach PLN.
          </p>
        </div>

        <div className="mt-10 grid divide-y divide-[#D9E2EC] overflow-hidden rounded-xl border border-[#D9E2EC] bg-white md:grid-cols-2 md:divide-x md:divide-y-0">
          <div className="grid divide-y divide-[#D9E2EC]">
            <div className="p-6">
              <div className="flex items-center gap-2.5 text-[#C2410C]">
                <CalendarClock className="h-5 w-5" />
                <h3 className="font-bold text-[#0F172A]">Pułapki 60-dniowych wypowiedzeń</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                HubSpot, GitHub czy Figma wymagają pisemnej rezygnacji 30–60 dni przed końcem umowy.
                Jeden przegapiony mail zamraża 40–90 tys. PLN na kolejny rok bez pola do negocjacji.
              </p>
            </div>
            <div className="p-6">
              <div className="flex items-center gap-2.5 text-[#0B4F4A]">
                <UserX className="h-5 w-5" />
                <h3 className="font-bold text-[#0F172A]">Offboarding i licencje zombie (NIS2 / RODO)</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                Były współpracownik B2B potrafi przez pół roku figurować w płatnej puli Slacka,
                Figmy, Cursora i HubSpota. To jednocześnie realna strata pieniędzy i naruszenie
                kontroli dostępu.
              </p>
            </div>
          </div>

          <div className="grid divide-y divide-[#D9E2EC]">
            <div className="p-6">
              <div className="flex items-center gap-2.5 text-[#C2410C]">
                <Coins className="h-5 w-5" />
                <h3 className="font-bold text-[#0F172A]">Ukryty spread FX 3,5–5% na kartach PLN</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                Ponad 80% SaaS-ów rozlicza się w USD i EUR. SubRadar automatycznie porównuje pobrane
                kwoty z wyciągu bankowego ze średnim kursem NBP i pokazuje dokładny koszt przewalutowania.
              </p>
            </div>
            <div className="p-6">
              <div className="flex items-center gap-2.5 text-[#0B4F4A]">
                <FileWarning className="h-5 w-5" />
                <h3 className="font-bold text-[#0F172A]">Brakujące faktury Import Usług (VAT-UE / KSeF)</h3>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                Przed 25. dniem miesiąca księgowość ręcznie ściga właścicieli kart po PDF-y z OpenAI,
                Vercel i Adobe. SubRadar pilnuje kompletności dokumentów i eksportuje gotową paczkę CSV.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Capabilities band */}
      <section id="moduly" className="border-y border-[#D9E2EC] bg-white py-16">
        <div className="mx-auto max-w-6xl px-6">
          <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
            Jeden rejestr operacyjny dla CFO, Księgowości i Head of IT
          </h2>

          <div className="mt-8 grid gap-6 md:grid-cols-3">
            <div className="border-t-2 border-[#0B4F4A] pt-4">
              <FileSpreadsheet className="h-5 w-5 text-[#0B4F4A]" />
              <h3 className="mt-3 font-bold text-[#0F172A]">Skaner CSV z polskich banków</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Wgraj wyciąg z mBanku, ING, PKO BP lub Revolut Business. Silnik rozpoznaje ponad 30
                najpopularniejszych dostawców SaaS, oznacza Shadow IT i wylicza straty kursowe.
              </p>
            </div>
            <div className="border-t-2 border-[#C2410C] pt-4">
              <CalendarClock className="h-5 w-5 text-[#C2410C]" />
              <h3 className="mt-3 font-bold text-[#0F172A]">Tarcza Odnowień i Playbooki</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Osobny kalendarz ostatecznych terminów wypowiedzeń (.ics), baza benchmarków
                rabatowych oraz generator pism negocjacyjnych i rezygnacji po polsku i angielsku.
              </p>
            </div>
            <div className="border-t-2 border-[#15803D] pt-4">
              <Building2 className="h-5 w-5 text-[#15803D]" />
              <h3 className="mt-3 font-bold text-[#0F172A]">Kill-Switch Offboardingu + VAT-UE</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Odbieranie wszystkich licencji odchodzącego pracownika jednym kliknięciem wraz z
                niezmiennym wpisem w rejestrze audytowym i raportem do biura rachunkowego.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing in PLN */}
      <section id="cennik" className="mx-auto max-w-6xl px-6 py-16">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A]">
              Przejrzysty cennik B2B w PLN
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Faktura VAT 23% w KSeF. Gwarancja zwrotu 2x ROI z wykrytych oszczędności w 60 dni.
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-3">
          {[
            {
              name: 'Starter',
              price: '690 zł',
              desc: 'Dla software house’ów i agencji do 35 osób',
              features: [
                'Do 40 monitorowanych subskrypcji',
                'Import CSV (mBank, ING, PKO, Revolut)',
                'Kalendarz wypowiedzeń (.ics) i alerty',
                'Eksport paczki VAT-UE / Import Usług',
              ],
              featured: false,
            },
            {
              name: 'Growth',
              price: '1 890 zł',
              desc: 'Dla rosnących firm 35–150 osób',
              features: [
                'Nielimitowana liczba subskrypcji i działów',
                'Offboarding Kill-Switch i audyt zombie seats',
                'Baza benchmarków rabatowych i generator pism PL/EN',
                'Role RBAC (CFO, Księgowość, IT Security) + Audit Log',
              ],
              featured: true,
            },
            {
              name: 'Enterprise',
              price: '4 900 zł',
              desc: 'Dla grup kapitałowych i firm >150 osób',
              features: [
                'Obsługa wielu spółek (wiele numerów NIP)',
                'Dedykowany negocjator kontraktów (AWS / HubSpot)',
                'Zgodność z procedurami NIS2 / ISO 27001',
                'Wdrożenie On-Premise / Docker Private Cloud',
              ],
              featured: false,
            },
          ].map((tier) => (
            <div
              key={tier.name}
              className={`flex flex-col justify-between rounded-xl border p-6 ${
                tier.featured
                  ? 'border-[#0B4F4A] bg-[#0B3B38] text-white'
                  : 'border-[#D9E2EC] bg-white text-[#0F172A]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold">{tier.name}</h3>
                  {tier.featured && (
                    <span className="rounded bg-white/15 px-2 py-0.5 text-xs font-semibold text-white">
                      Najczęstszy wybór
                    </span>
                  )}
                </div>
                <p className={`mt-1 text-xs ${tier.featured ? 'text-teal-100' : 'text-[#475569]'}`}>
                  {tier.desc}
                </p>
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="font-num text-3xl font-bold">{tier.price}</span>
                  <span className={`text-xs ${tier.featured ? 'text-teal-200' : 'text-[#475569]'}`}>
                    netto / mies.
                  </span>
                </div>
                <ul className="mt-6 space-y-2.5 text-sm">
                  {tier.features.map((f) => (
                    <li key={f} className="flex items-start gap-2">
                      <Check
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          tier.featured ? 'text-emerald-300' : 'text-[#0B4F4A]'
                        }`}
                      />
                      <span className={tier.featured ? 'text-teal-50' : 'text-[#334155]'}>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                disabled={demoLoading}
                onClick={() => onLaunchDemo('ADMIN')}
                className={`mt-8 w-full rounded-lg px-4 py-2.5 text-sm font-semibold disabled:opacity-60 ${
                  tier.featured
                    ? 'bg-white text-[#0B3B38] hover:bg-teal-50'
                    : 'border border-[#D9E2EC] bg-[#F6F8FA] text-[#0F172A] hover:bg-[#EDF1F5]'
                }`}
              >
                {demoLoading ? 'Uruchamianie demo...' : 'Przetestuj w środowisku demo'}
              </button>
            </div>
          ))}
        </div>
      </section>

      {/* Security architecture band */}
      <section id="bezpieczenstwo" className="border-t border-[#D9E2EC] bg-[#0B3B38] py-14 text-white">
        <div className="mx-auto max-w-6xl px-6">
          <div className="flex flex-col justify-between gap-8 lg:flex-row lg:items-center">
            <div className="max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-teal-200">
                <Lock className="h-4 w-4" />
                Architektura Security-by-Design
              </div>
              <h2 className="mt-2 text-2xl font-bold tracking-tight">
                Zaprojektowane z myślą o bezpieczeństwie danych finansowych
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-teal-100">
                Hasła zabezpieczone algorytmem scrypt z losową solą, sesje HttpOnly weryfikowane po
                stronie serwera, ścisła izolacja wielodostępowa po org_id, ochrona CSRF i Rate
                Limiting, neutralizacja CSV Formula Injection oraz pełny rejestr audytowy.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              {[
                'scrypt + timingSafeEqual',
                'RBAC (4 role)',
                'Ochrona CSRF & Helmet CSP',
                'Walidacja NIP (mod-11)',
                'CSV Injection Guard',
                'Niezmienny Audit Log',
              ].map((item) => (
                <div
                  key={item}
                  className="rounded-lg border border-white/15 bg-white/5 px-3 py-2.5 font-medium text-teal-50"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
