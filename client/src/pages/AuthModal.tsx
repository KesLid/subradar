import { useState } from 'react';
import { X, Shield, KeyRound, Building2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Organization, User } from '../types';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  onClose: () => void;
  onAuthenticated: (user: User, org: Organization) => void;
  onLaunchDemo: (role: 'ADMIN' | 'FINANCE' | 'IT_SECURITY') => Promise<void>;
}

export function AuthModal({
  initialMode,
  onClose,
  onAuthenticated,
  onLaunchDemo,
}: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [companyName, setCompanyName] = useState('');
  const [nip, setNip] = useState('');
  const [employeeCount, setEmployeeCount] = useState(35);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        const res = await apiRequest<{ user: User; organization: Organization }>('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        });
        onAuthenticated(res.user, res.organization);
      } else {
        const res = await apiRequest<{ user: User; organization: Organization }>(
          '/api/auth/register',
          {
            method: 'POST',
            body: JSON.stringify({
              companyName,
              nip,
              employeeCount,
              fullName,
              email,
              password,
            }),
          }
        );
        onAuthenticated(res.user, res.organization);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się uwierzytelnić.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#D9E2EC] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#D9E2EC] bg-[#F6F8FA] px-5 py-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#0B4F4A]" />
            <h2 className="text-base font-bold text-[#0F172A]">
              {mode === 'login' ? 'Logowanie do SubRadar' : 'Utwórz firmowe konto SubRadar'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-[#475569] hover:bg-[#EDF1F5] hover:text-[#0F172A]"
            aria-label="Zamknij"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-5">
          {/* Quick demo role entry */}
          <div className="mb-5 rounded-lg border border-[#D9E2EC] bg-[#F6F8FA] p-3.5">
            <div className="text-xs font-semibold text-[#0F172A]">
              Szybkie wejście do środowiska Demo (TechForge Sp. z o.o.)
            </div>
            <p className="mt-0.5 text-xs text-[#475569]">
              Wybierz rolę, aby przetestować realne uprawnienia RBAC:
            </p>
            <div className="mt-2.5 grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => onLaunchDemo('ADMIN')}
                className="rounded-md bg-[#0B4F4A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F766E]"
              >
                CFO (Admin)
              </button>
              <button
                type="button"
                onClick={() => onLaunchDemo('FINANCE')}
                className="rounded-md border border-[#D9E2EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#EDF1F5]"
              >
                Księgowość
              </button>
              <button
                type="button"
                onClick={() => onLaunchDemo('IT_SECURITY')}
                className="rounded-md border border-[#D9E2EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#EDF1F5]"
              >
                IT Security
              </button>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155]">
                      Nazwa firmy
                    </label>
                    <div className="relative">
                      <Building2 className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-[#94A3B8]" />
                      <input
                        type="text"
                        required
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="np. PolCode Sp. z o.o."
                        className="w-full rounded-lg border border-[#D9E2EC] py-2 pr-3 pl-8 text-sm focus:border-[#0B4F4A] focus:outline-none"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155]">
                      NIP (10 cyfr)
                    </label>
                    <input
                      type="text"
                      required
                      value={nip}
                      onChange={(e) => setNip(e.target.value)}
                      placeholder="np. 5261040828"
                      className="font-num w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm focus:border-[#0B4F4A] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#334155]">
                      Imię i nazwisko
                    </label>
                    <input
                      type="text"
                      required
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Jan Kowalski"
                      className="w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm focus:border-[#0B4F4A] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#334155]">
                      Zespół
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={50000}
                      value={employeeCount}
                      onChange={(e) => setEmployeeCount(Number(e.target.value))}
                      className="font-num w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm focus:border-[#0B4F4A] focus:outline-none"
                    />
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">
                Firmowy adres e-mail
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="cfo@techforge.pl"
                className="w-full rounded-lg border border-[#D9E2EC] px-3 py-2 text-sm focus:border-[#0B4F4A] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#334155]">Hasło</label>
              <div className="relative">
                <KeyRound className="pointer-events-none absolute top-2.5 left-2.5 h-4 w-4 text-[#94A3B8]" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={mode === 'register' ? 'Min. 10 znaków, duża litera i cyfra' : '••••••••••'}
                  className="w-full rounded-lg border border-[#D9E2EC] py-2 pr-3 pl-8 text-sm focus:border-[#0B4F4A] focus:outline-none"
                />
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-lg bg-[#0B4F4A] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60"
            >
              {submitting
                ? 'Weryfikacja...'
                : mode === 'login'
                  ? 'Zaloguj bezpiecznie'
                  : 'Utwórz środowisko firmy'}
            </button>
          </form>

          <div className="mt-4 border-t border-[#EDF1F5] pt-3 text-center text-xs text-[#475569]">
            {mode === 'login' ? (
              <>
                Nowa organizacja?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('register');
                    setError(null);
                  }}
                  className="font-semibold text-[#0B4F4A] hover:underline"
                >
                  Zarejestruj firmę po NIP
                </button>
              </>
            ) : (
              <>
                Masz już konto?{' '}
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                  }}
                  className="font-semibold text-[#0B4F4A] hover:underline"
                >
                  Wróć do logowania
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
