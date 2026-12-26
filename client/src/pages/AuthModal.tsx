import { useEffect, useState } from 'react';
import { X, Shield, KeyRound, Building2 } from 'lucide-react';
import { apiRequest } from '../lib/api';
import type { Organization, User } from '../types';

interface AuthModalProps {
  initialMode: 'login' | 'register';
  demoLoading?: boolean;
  onClose: () => void;
  onAuthenticated: (user: User, org: Organization) => void;
  onLaunchDemo: (role: 'ADMIN' | 'FINANCE' | 'IT_SECURITY') => Promise<void>;
}

export function AuthModal({
  initialMode,
  demoLoading = false,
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
  const [employeeCount, setEmployeeCount] = useState('35');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const isBusy = submitting || demoLoading;

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isBusy) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isBusy, onClose]);

  async function handleDemoClick(role: 'ADMIN' | 'FINANCE' | 'IT_SECURITY') {
    setError(null);
    try {
      await onLaunchDemo(role);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Nie udało się uruchomić środowiska demo.');
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (mode === 'register') {
      const parsedEmployees = Number.parseInt(employeeCount, 10);
      if (!Number.isInteger(parsedEmployees) || parsedEmployees < 1 || parsedEmployees > 50000) {
        setError('Liczba osób w zespole musi wynosić od 1 do 50 000.');
        return;
      }
      if (password.length < 10 || !/[A-Z]/.test(password) || !/[0-9]/.test(password)) {
        setError('Hasło musi mieć minimum 10 znaków, zawierać wielką literę oraz cyfrę.');
        return;
      }
    }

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
              employeeCount: Number.parseInt(employeeCount, 10),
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
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isBusy) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl border border-[#D9E2EC] bg-white shadow-xl">
        <div className="flex items-center justify-between border-b border-[#D9E2EC] bg-[#F6F8FA] px-5 py-4">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-[#0B4F4A]" />
            <h2 id="auth-modal-title" className="text-base font-bold text-[#0F172A]">
              {mode === 'login' ? 'Logowanie do SubRadar' : 'Utwórz firmowe konto SubRadar'}
            </h2>
          </div>
          <button
            type="button"
            disabled={isBusy}
            onClick={onClose}
            className="rounded-md p-1 text-[#475569] hover:bg-[#EDF1F5] hover:text-[#0F172A] disabled:opacity-50"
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
                disabled={isBusy}
                onClick={() => handleDemoClick('ADMIN')}
                className="rounded-md bg-[#0B4F4A] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-60"
              >
                CFO (Admin)
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleDemoClick('FINANCE')}
                className="rounded-md border border-[#D9E2EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#EDF1F5] disabled:opacity-60"
              >
                Księgowość
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => handleDemoClick('IT_SECURITY')}
                className="rounded-md border border-[#D9E2EC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] hover:bg-[#EDF1F5] disabled:opacity-60"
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
                        minLength={2}
                        maxLength={120}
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
                      minLength={2}
                      maxLength={100}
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
                      required
                      min={1}
                      max={50000}
                      value={employeeCount}
                      onChange={(e) => setEmployeeCount(e.target.value)}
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
                  minLength={mode === 'register' ? 10 : 1}
                  maxLength={128}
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
              disabled={isBusy}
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
