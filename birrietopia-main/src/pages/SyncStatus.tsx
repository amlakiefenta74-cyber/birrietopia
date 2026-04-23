import React from 'react';
import { ArrowLeft, Cloud, CloudOff, RefreshCw, Shield, Smartphone, Check, Clock, Crown } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useSubscription } from '@/context/SubscriptionContext';

export default function SyncStatus() {
  const navigate = useNavigate();
  const { t, transactions, wallets, diftarPeople, debts, syncState, triggerSync } = useApp();
  const { isStaff } = useAuth();
  const { canUseFeature } = useSubscription();
  const isOnline = syncState.isOnline;
  const lastBackupDate = localStorage.getItem('birrietopia_backup_date') || null;

  if (isStaff) {
    return <Navigate to="/" replace />;
  }

  if (!canUseFeature('cloud_sync')) {
    return <Navigate to="/subscription" replace />;
  }

  const dataStats = [
    { label: t('transactions'), count: transactions.length, icon: '💰' },
    { label: t('wallets'), count: wallets.length, icon: '👛' },
    { label: t('people'), count: diftarPeople.length, icon: '👥' },
    { label: t('debts'), count: debts.length, icon: '📒' },
  ];

  return (
    <div className="min-h-screen bg-background flex justify-center">
      <div className="w-full max-w-[430px] min-h-screen pb-8">
        <div className="bg-primary pt-12 pb-6 px-5 relative overflow-hidden">
          <div className="absolute top-0 right-0 w-40 h-40 rounded-full bg-primary-foreground/5 -translate-y-10 translate-x-10" />
          <button onClick={() => navigate(-1)}
            className="flex items-center gap-1 text-primary-foreground/70 text-sm mb-4 relative z-10">
            <ArrowLeft size={16} /> {t('back')}
          </button>
          <div className="flex items-center gap-3 relative z-10">
            <div className={`w-11 h-11 rounded-2xl flex items-center justify-center ${isOnline ? 'bg-accent/20' : 'bg-red-500/20'}`}>
              {isOnline ? <Cloud size={22} className="text-accent" /> : <CloudOff size={22} className="text-red-400" />}
            </div>
            <div>
              <h1 className="text-primary-foreground text-xl font-bold">{t('cloudSync')}</h1>
              <p className={`text-xs ${isOnline ? 'text-accent' : 'text-red-300'}`}>
                {isOnline ? t('online') : t('offline')}
              </p>
            </div>
          </div>
        </div>

        <div className="px-4 mt-4 space-y-4">
          <div className="bg-card rounded-2xl p-4 border border-border">
            <div className="flex items-center gap-3 mb-4">
              <div className={`w-3 h-3 rounded-full ${isOnline ? 'bg-accent animate-pulse' : 'bg-red-500'}`} />
              <p className="text-sm font-semibold text-foreground">
                {isOnline ? t('connected') : t('offlineMode')}
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <Clock size={14} className="text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{t('lastBackup')}</span>
                </div>
                <span className="text-xs text-foreground font-medium">
                  {lastBackupDate || t('never')}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <RefreshCw size={14} className="text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{t('syncStatus')}</span>
                </div>
                <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${syncState.mode === 'local+cloud' ? 'text-emerald-700 bg-emerald-50' : 'text-amber-600 bg-amber-50'}`}>
                  {syncState.mode === 'local+cloud' ? `${t('connected')} + ${t('cloudSync')}` : t('localOnly')}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <Shield size={14} className="text-muted-foreground" />
                  <span className="text-xs text-muted-foreground">{t('encryption')}</span>
                </div>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                  {syncState.cloudConfigured ? t('connected') : t('comingSoon')}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <div className="flex items-center gap-2">
                  <RefreshCw size={14} className={`text-muted-foreground ${syncState.isSyncing ? 'animate-spin' : ''}`} />
                  <span className="text-xs text-muted-foreground">{t('queue')}</span>
                </div>
                <span className="text-xs text-foreground font-medium">{syncState.pendingCount}</span>
              </div>
            </div>
          </div>

          <div className="bg-card rounded-2xl p-4 border border-border">
            <p className="text-sm font-semibold text-foreground mb-3">{t('localDataSummary')}</p>
            <div className="grid grid-cols-2 gap-2">
              {dataStats.map(stat => (
                <div key={stat.label} className="bg-muted rounded-xl p-3 text-center">
                  <span className="text-xl">{stat.icon}</span>
                  <p className="text-lg font-bold text-foreground mt-1">{stat.count}</p>
                  <p className="text-[10px] text-muted-foreground">{stat.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-card rounded-2xl p-4 border border-border">
            <div className="flex items-center gap-2 mb-3">
              <Smartphone size={16} className="text-primary" />
              <p className="text-sm font-semibold text-foreground">{t('devices')}</p>
            </div>
            <div className="bg-muted rounded-xl p-3 flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-accent/15 flex items-center justify-center">
                <Smartphone size={16} className="text-accent" />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">{t('thisDevice')}</p>
                <p className="text-xs text-muted-foreground">{t('active')}</p>
              </div>
              <Check size={16} className="text-accent" />
            </div>
            <p className="text-xs text-muted-foreground mt-3 text-center">{t('multiDeviceProOnly')}</p>
          </div>

          <div className="bg-accent/10 border border-accent/30 rounded-2xl p-4 flex items-center gap-3">
            <Crown size={20} className="text-accent flex-shrink-0" />
            <div className="flex-1">
              <p className="text-sm font-semibold text-foreground">{syncState.mode === 'local+cloud' ? t('cloudSync') : t('enableCloudSync')}</p>
              <p className="text-xs text-muted-foreground">{syncState.lastSyncAt ?? t('accessAnywhere')}</p>
            </div>
            {syncState.mode === 'local+cloud' ? (
              <button onClick={triggerSync} className="px-3 py-1.5 bg-accent text-accent-foreground text-xs font-medium rounded-lg">
                {syncState.isSyncing ? t('syncStatus') : t('syncNow')}
              </button>
            ) : (
              <button onClick={() => navigate('/subscription')}
                className="px-3 py-1.5 bg-accent text-accent-foreground text-xs font-medium rounded-lg">
                {t('upgrade')}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
