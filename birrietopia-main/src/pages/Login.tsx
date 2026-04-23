import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Mail, Phone, Eye, EyeOff, ArrowRight } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useSubscription } from '@/context/SubscriptionContext';

type AuthMode = 'login' | 'signup';
type AuthMethod = 'email' | 'phone';

export default function Login() {
  const navigate = useNavigate();
  const { t, language } = useApp();
  const { loginWithCredentials, sendMagicLink } = useAuth();
  const { providerMode } = useSubscription();
  const [mode, setMode] = useState<AuthMode>('login');
  const [method, setMethod] = useState<AuthMethod>('phone');
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({ email: '', phone: '', password: '', name: '' });

  const handleSubmit = async () => {
    if (providerMode === 'PRO_MODE' && method === 'email' && form.email) {
      if (mode === 'login' && !form.password) {
        await sendMagicLink(form.email);
      } else {
        await loginWithCredentials({ email: form.email, password: form.password, name: form.name, mode });
      }
    } else {
      await loginWithCredentials({
        email: form.email || `${form.phone || 'offline'}@birrietopia.local`,
        password: form.password,
        name: form.name,
        mode,
      });
    }
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen flex flex-col">
        <div className="bg-primary pt-16 pb-10 px-6 text-center relative overflow-hidden">
          <div className="absolute top-0 right-0 w-48 h-48 rounded-full bg-primary-foreground/5 -translate-y-12 translate-x-12" />
          <div className="w-16 h-16 rounded-2xl bg-primary-foreground/15 flex items-center justify-center mx-auto mb-4">
            <span className="text-primary-foreground font-bold text-2xl">ቢ</span>
          </div>
          <h1 className="text-primary-foreground text-2xl font-bold">Birrietopia</h1>
          <p className="text-accent text-sm mt-1">{t('financeForSME')}</p>
        </div>

        <div className="flex-1 px-6 pt-6 pb-8 space-y-5">
          {providerMode === 'FREE_MODE' && (
            <div className="rounded-2xl bg-muted px-4 py-3 text-xs text-muted-foreground">
              {language === 'am' ? 'ነፃ ሁኔታ ሙሉ በሙሉ ኦፍላይን ነው። መግባት የሚያስፈልገው ፕሮ ከሆነ ብቻ ነው።' : 'Free mode runs fully offline. Sign-in is only needed after switching to Pro.'}
            </div>
          )}

          <div className="bg-muted rounded-2xl p-1 flex">
            {(['login', 'signup'] as AuthMode[]).map((currentMode) => (
              <button
                key={currentMode}
                onClick={() => setMode(currentMode)}
                className={`flex-1 py-2.5 rounded-xl text-sm font-medium transition-all ${mode === currentMode ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground'}`}
              >
                {currentMode === 'login' ? t('login') : t('signUp')}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            {([
              { key: 'phone' as AuthMethod, icon: Phone, label: t('phone') },
              { key: 'email' as AuthMethod, icon: Mail, label: t('email') },
            ]).map((authMethod) => (
              <button
                key={authMethod.key}
                onClick={() => setMethod(authMethod.key)}
                className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl border transition-all ${method === authMethod.key ? 'border-accent bg-brand-green-light' : 'border-border bg-muted'}`}
              >
                <authMethod.icon size={16} className={method === authMethod.key ? 'text-accent' : 'text-muted-foreground'} />
                <span className={`text-sm ${method === authMethod.key ? 'text-primary font-medium' : 'text-muted-foreground'}`}>{authMethod.label}</span>
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {mode === 'signup' && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{t('businessName')}</label>
                <input
                  placeholder={language === 'am' ? 'ለምሳሌ ሰላም ቡና' : 'e.g. Selam Coffee'}
                  value={form.name}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none focus:border-accent transition-colors"
                />
              </div>
            )}

            {method === 'phone' ? (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{t('phoneNumber')}</label>
                <div className="flex gap-2">
                  <div className="px-3 py-3 rounded-xl bg-muted border border-border text-sm flex items-center gap-1">🇪🇹 +251</div>
                  <input
                    type="tel"
                    placeholder="9XX XXX XXXX"
                    value={form.phone}
                    onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
                    className="flex-1 px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none focus:border-accent transition-colors"
                  />
                </div>
              </div>
            ) : (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{t('email')}</label>
                <input
                  type="email"
                  placeholder="you@example.com"
                  value={form.email}
                  onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none focus:border-accent transition-colors"
                />
              </div>
            )}

            {providerMode === 'PRO_MODE' && (
              <div>
                <label className="text-xs text-muted-foreground mb-1 block">{t('password')}</label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
                    className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none focus:border-accent transition-colors pr-10"
                  />
                  <button onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2">
                    {showPassword ? <EyeOff size={16} className="text-muted-foreground" /> : <Eye size={16} className="text-muted-foreground" />}
                  </button>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => void handleSubmit()}
            className="w-full py-3.5 rounded-xl bg-primary text-primary-foreground font-semibold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
          >
            {providerMode === 'PRO_MODE' && mode === 'login' && !form.password ? (language === 'am' ? 'Magic Link ላክ' : 'Send Magic Link') : mode === 'login' ? t('login') : t('createAccount')}
            <ArrowRight size={18} />
          </button>

          <button onClick={() => navigate('/')} className="w-full py-2.5 text-muted-foreground text-sm">
            {t('skipOffline')}
          </button>
        </div>
      </div>
    </div>
  );
}
