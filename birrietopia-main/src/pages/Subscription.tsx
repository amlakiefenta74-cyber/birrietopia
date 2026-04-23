import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, X, Crown, Zap, ArrowLeft, Smartphone } from 'lucide-react';
import { useApp } from '@/context/AppContext';
import { useSubscription } from '@/context/SubscriptionContext';

type Plan = 'free' | 'pro';
type Billing = 'monthly' | 'yearly';

const features = [
  { key: 'transactions', free: true, pro: true, en: 'Basic Transactions', am: 'መሰረታዊ ግብይቶች' },
  { key: 'dashboard', free: true, pro: true, en: 'Dashboard', am: 'ዳሽቦርድ' },
  { key: 'offline', free: true, pro: true, en: 'Offline Mode', am: 'ከመስመር ውጪ ሁኔታ' },
  { key: 'categories', free: true, pro: true, en: 'Basic Categories', am: 'መሰረታዊ ምድቦች' },
  { key: 'inventory', free: true, pro: true, en: 'Inventory (Suke)', am: 'Inventory (Suke)' },
  { key: 'cloud', free: false, pro: true, en: 'Cloud Sync', am: 'ደመና ማመሳሰል' },
  { key: 'multidevice', free: false, pro: true, en: 'Multi-Device Access', am: 'ብዙ መሣሪያ' },
  { key: 'debter', free: false, pro: true, en: 'Digital Debter (ደብተር)', am: 'ዲጂታል ደብተር' },
  { key: 'wallets', free: false, pro: true, en: 'Multi-Wallet System', am: 'ብዙ ዋሌት' },
  { key: 'export', free: false, pro: true, en: 'Export (PDF / Excel)', am: 'ወደ ውጭ ላክ' },
  { key: 'reports', free: false, pro: true, en: 'Advanced Reports', am: 'ጥልቅ ሪፖርቶች' },
  { key: 'roles', free: false, pro: true, en: 'Team Roles', am: 'የቡድን ሚና' },
];

export default function Subscription() {
  const navigate = useNavigate();
  const { language, t } = useApp();
  const { setPlan, plan, licenseKey } = useSubscription();
  const [billing, setBilling] = useState<Billing>('monthly');
  const [selectedPlan, setSelectedPlan] = useState<Plan>(plan === 'free' ? 'free' : 'pro');
  const [manualLicenseKey, setManualLicenseKey] = useState(licenseKey ?? '');

  const monthlyPrice = 150;
  const yearlyPrice = 1500;
  const monthlySavings = (monthlyPrice * 12) - yearlyPrice;

  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen pb-8">
        <div className="bg-primary pt-12 pb-6 px-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-primary-foreground/5 -translate-y-10 translate-x-10" />
          <button onClick={() => navigate(-1)} className="flex items-center gap-1 text-primary-foreground/70 text-sm mb-4 relative z-10">
            <ArrowLeft size={16} /> {t('back')}
          </button>
          <div className="flex items-center gap-3 relative z-10">
            <div className="w-11 h-11 rounded-2xl bg-accent/20 flex items-center justify-center">
              <Crown size={22} className="text-accent" />
            </div>
            <div>
              <h1 className="text-primary-foreground text-xl font-bold">{t('goPro')}</h1>
              <p className="text-accent text-xs">{t('unlockPower')}</p>
            </div>
          </div>
        </div>

        <div className="px-4 mt-4 space-y-4">
          <div className="bg-accent/10 border border-accent/30 rounded-2xl p-4 flex items-center gap-3">
            <Zap size={20} className="text-accent flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-foreground">{t('freeTrial')}</p>
              <p className="text-xs text-muted-foreground">{t('freeTrialDesc')}</p>
            </div>
          </div>

          <div className="bg-card rounded-2xl p-1 flex border border-border">
            <button onClick={() => setBilling('monthly')}
              className={`flex-1 py-3 rounded-xl text-sm font-medium transition-all ${
                billing === 'monthly' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
              }`}>
              {t('monthly')}
            </button>
            <button onClick={() => setBilling('yearly')}
              className={`flex-1 py-3 rounded-xl text-sm font-medium transition-all relative ${
                billing === 'yearly' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground'
              }`}>
              {t('yearly')}
              <span className="absolute -top-2 right-2 bg-accent text-accent-foreground text-[9px] font-bold px-1.5 py-0.5 rounded-full">
                {t('save2mo')}
              </span>
            </button>
          </div>

          <div className="space-y-3">
            <button onClick={() => setSelectedPlan('free')}
              className={`w-full rounded-2xl p-4 border-2 text-left transition-all ${
                selectedPlan === 'free' ? 'border-accent bg-accent/5' : 'border-border bg-card'
              }`}>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground">{t('freePlan')}</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{t('basicFeatures')}</p>
                </div>
                <p className="text-2xl font-bold text-foreground">0 <span className="text-sm text-muted-foreground">ETB</span></p>
              </div>
            </button>

            <button onClick={() => setSelectedPlan('pro')}
              className={`w-full rounded-2xl p-4 border-2 text-left transition-all relative ${
                selectedPlan === 'pro' ? 'border-accent bg-accent/5' : 'border-border bg-card'
              }`}>
              <div className="absolute -top-2.5 left-4 bg-accent text-accent-foreground text-[10px] font-bold px-2 py-0.5 rounded-full">
                {t('recommended')}
              </div>
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
                    <Crown size={14} className="text-accent" />
                    {t('proPlan')}
                  </p>
                  <p className="text-xs text-muted-foreground mt-0.5">{t('allFeatures')}</p>
                </div>
                <div className="text-right">
                  <p className="text-2xl font-bold text-foreground">
                    {billing === 'monthly' ? monthlyPrice : yearlyPrice}
                    <span className="text-sm text-muted-foreground"> ETB</span>
                  </p>
                  <p className="text-[10px] text-muted-foreground">
                    /{billing === 'monthly' ? t('month') : t('year')}
                  </p>
                </div>
              </div>
              {billing === 'yearly' && (
                <p className="text-[11px] text-accent font-medium mt-2">
                  💰 {language === 'am' ? `${monthlySavings} ብር ቆጥበዋል` : `Save ${monthlySavings} ETB/year`}
                </p>
              )}
            </button>
          </div>

          <div className="bg-card rounded-2xl p-4 border border-border">
            <p className="text-sm font-semibold text-foreground mb-3">{t('featureComparison')}</p>
            <div className="space-y-2.5">
              {features.map(f => (
                <div key={f.key} className="flex items-center justify-between text-xs">
                  <span className="text-foreground">{language === 'am' ? f.am : f.en}</span>
                  <div className="flex gap-6">
                    <div className="w-8 flex justify-center">
                      {f.free ? <Check size={14} className="text-accent" /> : <X size={14} className="text-muted-foreground/40" />}
                    </div>
                    <div className="w-8 flex justify-center">
                      {f.pro ? <Check size={14} className="text-accent" /> : <X size={14} className="text-muted-foreground/40" />}
                    </div>
                  </div>
                </div>
              ))}
              <div className="flex items-center justify-end text-[10px] text-muted-foreground gap-6 border-t border-border pt-2">
                <span className="w-8 text-center">{t('free')}</span>
                <span className="w-8 text-center font-semibold text-accent">{t('pro')}</span>
              </div>
            </div>
          </div>

          <div className="bg-card rounded-2xl p-4 border border-border">
            <p className="text-sm font-semibold text-foreground mb-3">{t('paymentMethods')}</p>
            <div className="space-y-2">
              {[
                { name: 'Telebirr', color: '#2563EB' },
                { name: 'CBE Birr', color: '#16A34A' },
                { name: 'Chapa', color: '#7C3AED' },
              ].map(pm => (
                <div key={pm.name} className="flex items-center justify-between py-2.5 px-3 bg-muted rounded-xl">
                  <div className="flex items-center gap-2">
                    <Smartphone size={16} style={{ color: pm.color }} />
                    <span className="text-sm text-foreground">{pm.name}</span>
                  </div>
                  <span className="text-[10px] text-muted-foreground bg-border px-2 py-0.5 rounded-full">{t('comingSoon')}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-card rounded-2xl p-4 border border-border">
            <p className="text-sm font-semibold text-foreground mb-3">{language === 'am' ? 'የፕሮ ፍቃድ ቁልፍ' : 'Manual Pro License Key'}</p>
            <input
              value={manualLicenseKey}
              onChange={(e) => setManualLicenseKey(e.target.value)}
              placeholder={language === 'am' ? 'license-pro-001' : 'license-pro-001'}
              className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none"
            />
            <p className="text-[11px] text-muted-foreground mt-2">
              {language === 'am' ? 'አሁን በእጅ የሚሰጥ ፍቃድ ቁልፍ ነው። በኋላ ወደ ክፍያ እና ራስ-ሰር ምዝገባ ሊሻሻል ይችላል።' : 'This enables a simple manual upgrade path today and can later be replaced with automated billing.'}
            </p>
          </div>

          <button onClick={() => {
            if (selectedPlan === 'pro') {
              setPlan(billing === 'yearly' ? 'pro_yearly' : 'pro_monthly', { licenseKey: manualLicenseKey || 'manual-pro' });
              navigate('/login');
              return;
            }
            setPlan('free', { licenseKey: null });
            navigate('/');
          }}
            className="w-full py-3.5 rounded-xl bg-accent text-accent-foreground font-semibold text-sm active:scale-[0.98] transition-transform">
            {selectedPlan === 'pro' ? t('startFreeTrial') : t('continueWithFree')}
          </button>
        </div>
      </div>
    </div>
  );
}

