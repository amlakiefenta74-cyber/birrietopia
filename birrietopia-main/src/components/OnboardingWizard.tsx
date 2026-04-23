import React, { useState } from 'react';
import { Building2, Wallet, ArrowRight, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createTranslator } from '@/lib/translations';

interface OnboardingData {
  businessName: string;
  ownerName: string;
  currency: string;
  language: 'en' | 'am';
  wallets: Array<{ name: string; nameAm: string; icon: string; color: string; balance: number }>;
}

interface Props {
  onComplete: (data: OnboardingData) => void;
}

const WALLET_PRESETS = [
  { nameKey: 'walletPresetCash', name: 'Cash', nameAm: 'ጥሬ ገንዘብ', icon: 'banknote', color: '#16A34A' },
  { nameKey: 'walletPresetTelebirr', name: 'Telebirr', nameAm: 'ቴሌብር', icon: 'smartphone', color: '#7C3AED' },
  { nameKey: 'walletPresetCbeBirr', name: 'CBE Birr', nameAm: 'ሲቢኢ ብር', icon: 'building2', color: '#2563EB' },
  { nameKey: 'walletPresetBankAccount', name: 'Bank Account', nameAm: 'ባንክ ሒሳብ', icon: 'building2', color: '#0891B2' },
] as const;

export function OnboardingWizard({ onComplete }: Props) {
  const [step, setStep] = useState(0);
  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [currency, setCurrency] = useState('ETB');
  const [language, setLanguage] = useState<'en' | 'am'>('en');
  const [selectedWallets, setSelectedWallets] = useState<Set<number>>(new Set([0]));

  const t = createTranslator(language);

  const toggleWallet = (idx: number) => {
    setSelectedWallets((prev) => {
      const next = new Set(prev);
      if (next.has(idx)) next.delete(idx);
      else next.add(idx);
      return next;
    });
  };

  const handleFinish = () => {
    const wallets = Array.from(selectedWallets).map((idx) => {
      const wallet = WALLET_PRESETS[idx];
      return {
        name: wallet.name,
        nameAm: wallet.nameAm,
        icon: wallet.icon,
        color: wallet.color,
        balance: 0,
      };
    });

    onComplete({
      businessName: businessName.trim() || t('myBusiness'),
      ownerName: ownerName.trim(),
      currency,
      language,
      wallets: wallets.length > 0 ? wallets : [{
        name: WALLET_PRESETS[0].name,
        nameAm: WALLET_PRESETS[0].nameAm,
        icon: WALLET_PRESETS[0].icon,
        color: WALLET_PRESETS[0].color,
        balance: 0,
      }],
    });
  };

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      <div className="max-w-md w-full space-y-6">
        <div className="flex gap-2 justify-center">
          {[0, 1, 2].map((i) => (
            <div key={i} className={`h-1.5 w-12 rounded-full transition-colors ${i <= step ? 'bg-primary' : 'bg-muted'}`} />
          ))}
        </div>

        {step === 0 && (
          <div className="space-y-6 animate-in fade-in">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                <Building2 className="text-primary" size={28} />
              </div>
              <h1 className="text-xl font-bold text-foreground">{t('welcomeBirrietopia')}</h1>
              <p className="text-sm text-muted-foreground">{t('financeForSME')}</p>
            </div>

            <div className="space-y-4">
              <div>
                <Label>{t('language')}</Label>
                <Select value={language} onValueChange={(value) => setLanguage(value as 'en' | 'am')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en">English</SelectItem>
                    <SelectItem value="am">አማርኛ</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label>{t('businessName')}</Label>
                <Input
                  value={businessName}
                  onChange={(event) => setBusinessName(event.target.value)}
                  placeholder={t('exampleSelamCoffee')}
                />
              </div>
              <div>
                <Label>{t('ownerName')}</Label>
                <Input
                  value={ownerName}
                  onChange={(event) => setOwnerName(event.target.value)}
                  placeholder={t('yourName')}
                />
              </div>
            </div>

            <Button className="w-full" onClick={() => setStep(1)}>
              {t('continue')} <ArrowRight size={16} className="ml-2" />
            </Button>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-6 animate-in fade-in">
            <div className="text-center space-y-2">
              <h2 className="text-xl font-bold text-foreground">{t('currency')}</h2>
              <p className="text-sm text-muted-foreground">{t('chooseCurrency')}</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                { code: 'ETB', labelKey: 'ethiopianBirr', symbol: 'ብር' },
                { code: 'USD', labelKey: 'usDollar', symbol: '$' },
              ].map((currencyOption) => (
                <button
                  key={currencyOption.code}
                  onClick={() => setCurrency(currencyOption.code)}
                  className={`p-4 rounded-xl border-2 text-left transition-colors ${
                    currency === currencyOption.code ? 'border-primary bg-primary/5' : 'border-border'
                  }`}
                >
                  <span className="text-lg font-bold text-foreground">{currencyOption.symbol}</span>
                  <p className="text-sm text-muted-foreground mt-1">{t(currencyOption.labelKey)}</p>
                </button>
              ))}
            </div>

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setStep(0)}>
                {t('back')}
              </Button>
              <Button className="flex-1" onClick={() => setStep(2)}>
                {t('continue')} <ArrowRight size={16} className="ml-2" />
              </Button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6 animate-in fade-in">
            <div className="text-center space-y-2">
              <div className="w-14 h-14 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto">
                <Wallet className="text-primary" size={28} />
              </div>
              <h2 className="text-xl font-bold text-foreground">{t('setUpWallets')}</h2>
              <p className="text-sm text-muted-foreground">{t('selectMoneyStorage')}</p>
            </div>

            <div className="space-y-3">
              {WALLET_PRESETS.map((wallet, idx) => (
                <button
                  key={wallet.nameKey}
                  onClick={() => toggleWallet(idx)}
                  className={`w-full flex items-center gap-3 p-4 rounded-xl border-2 transition-colors ${
                    selectedWallets.has(idx) ? 'border-primary bg-primary/5' : 'border-border'
                  }`}
                >
                  <div className="w-10 h-10 rounded-full flex items-center justify-center" style={{ backgroundColor: `${wallet.color}20`, color: wallet.color }}>
                    <Wallet size={20} />
                  </div>
                  <div className="flex-1 text-left">
                    <p className="font-medium text-foreground">{t(wallet.nameKey)}</p>
                  </div>
                  {selectedWallets.has(idx) && <Check size={20} className="text-primary" />}
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-border bg-muted/60 p-4 text-left">
              <p className="text-sm font-semibold text-foreground">{t('multiBusinessReady')}</p>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{t('multiBusinessReadyDesc')}</p>
              <p className="mt-2 text-xs text-muted-foreground">{t('addAnotherBusinessLater')}</p>
            </div>

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={() => setStep(1)}>
                {t('back')}
              </Button>
              <Button className="flex-1" onClick={handleFinish}>
                {t('getStarted')} <Check size={16} className="ml-2" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
