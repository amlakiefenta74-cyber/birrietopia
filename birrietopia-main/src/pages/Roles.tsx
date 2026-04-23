import React, { useState } from 'react';
import { ArrowLeft, Shield, Users, Eye, Plus, Crown } from 'lucide-react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useApp } from '@/context/AppContext';
import { useAuth } from '@/context/AuthContext';
import { useSubscription } from '@/context/SubscriptionContext';
import { canUserCreateStaffMember } from '@/services/staffService';
import { useToast } from '@/hooks/use-toast';

type Role = 'admin' | 'staff' | 'viewer';

interface TeamMember {
  id: string;
  name: string;
  phone: string;
  role: Role;
}

const roleConfig: Record<Role, { icon: React.ElementType; label: string; labelAm: string; desc: string; descAm: string; color: string }> = {
  admin: { icon: Crown, label: 'Admin (Owner)', labelAm: 'አስተዳዳሪ (ባለቤት)', desc: 'Full access: view, edit, delete, reports, manage team', descAm: 'ሙሉ መዳረሻ: ሁሉንም ማየት፣ መቀየር፣ መሰረዝ', color: '#F59E0B' },
  staff: { icon: Users, label: 'Staff (Cashier)', labelAm: 'ሰራተኛ (ገንዘብ ተቀባይ)', desc: 'Add transactions & sales. Cannot delete, view profit, or export', descAm: 'ግብይቶች ማከል ብቻ። መሰረዝ ወይም ትርፍ ማየት አይቻልም', color: '#2563EB' },
  viewer: { icon: Eye, label: 'View Only', labelAm: 'ማየት ብቻ', desc: 'View data only. Cannot edit or delete anything', descAm: 'ዳታ ማየት ብቻ። ምንም መቀየር አይቻልም', color: '#7C3AED' },
};

const mockMembers: TeamMember[] = [
  { id: '1', name: 'Yohannes Tadesse', phone: '0911-234-567', role: 'admin' },
  { id: '2', name: 'Meron Assefa', phone: '0922-345-678', role: 'staff' },
  { id: '3', name: 'Daniel Bekele', phone: '0933-456-789', role: 'viewer' },
];

export default function Roles() {
  const navigate = useNavigate();
  const { language, t } = useApp();
  const { isStaff, hasPermission, user } = useAuth();
  const { canUseFeature, isWithinLimit } = useSubscription();
  const { toast } = useToast();
  const [members] = useState<TeamMember[]>(mockMembers);
  const [showAdd, setShowAdd] = useState(false);
  const [addForm, setAddForm] = useState({ name: '', phone: '', role: 'staff' as Role });

  if (isStaff) {
    return <Navigate to="/" replace />;
  }

  if (!canUseFeature('team_roles')) {
    return <Navigate to="/subscription" replace />;
  }

  const handleOpenAdd = () => {
    const access = canUserCreateStaffMember({
      role: user?.role ?? 'owner',
      hasPermission,
      canUseFeature,
      isWithinLimit,
    }, members.length);

    if (!access.allowed) {
      toast({
        variant: 'destructive',
        title: t('accessRestricted'),
        description: t(access.reasonKey ?? 'staffCreateDenied'),
      });
      return;
    }

    setShowAdd(true);
  };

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
            <div className="w-11 h-11 rounded-2xl bg-primary-foreground/15 flex items-center justify-center">
              <Shield size={22} className="text-primary-foreground" />
            </div>
            <div>
              <h1 className="text-primary-foreground text-xl font-bold">{t('teamRoles')}</h1>
              <p className="text-accent text-xs">{t('managePermissions')}</p>
            </div>
          </div>
        </div>

        <div className="px-4 mt-4 space-y-4">
          <div className="bg-card rounded-2xl p-4 border border-border">
            <p className="text-sm font-semibold text-foreground mb-3">{t('roleTypes')}</p>
            <div className="space-y-3">
              {(Object.entries(roleConfig) as [Role, typeof roleConfig['admin']][]).map(([key, cfg]) => (
                <div key={key} className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ backgroundColor: cfg.color + '20' }}>
                    <cfg.icon size={16} style={{ color: cfg.color }} />
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">{language === 'am' ? cfg.labelAm : cfg.label}</p>
                    <p className="text-xs text-muted-foreground">{language === 'am' ? cfg.descAm : cfg.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="bg-card rounded-2xl p-4 border border-border">
            <div className="flex items-center justify-between mb-3">
              <p className="text-sm font-semibold text-foreground">{t('teamMembers')}</p>
              <button onClick={handleOpenAdd}
                className="flex items-center gap-1 text-accent text-xs font-medium">
                <Plus size={14} /> {t('addStaff')}
              </button>
            </div>
            <div className="space-y-2">
              {members.map(m => {
                const cfg = roleConfig[m.role];
                return (
                  <div key={m.id} className="flex items-center gap-3 p-3 bg-muted rounded-xl">
                    <div className="w-10 h-10 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: cfg.color + '20' }}>
                      <span className="font-semibold" style={{ color: cfg.color }}>{m.name.charAt(0)}</span>
                    </div>
                    <div className="flex-1">
                      <p className="text-sm font-medium text-foreground">{m.name}</p>
                      <p className="text-xs text-muted-foreground">{m.phone}</p>
                    </div>
                    <span className="text-[10px] font-medium px-2 py-1 rounded-full"
                      style={{ backgroundColor: cfg.color + '15', color: cfg.color }}>
                      {language === 'am' ? cfg.labelAm.split(' ')[0] : cfg.label.split(' ')[0]}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-accent/10 border border-accent/30 rounded-2xl p-4 flex items-center gap-3">
            <Crown size={20} className="text-accent flex-shrink-0" />
            <div>
              <p className="text-sm font-semibold text-foreground">{t('proFeature')}</p>
              <p className="text-xs text-muted-foreground">{t('teamRolesProOnly')}</p>
            </div>
            <button onClick={() => navigate('/subscription')}
              className="ml-auto px-3 py-1.5 bg-accent text-accent-foreground text-xs font-medium rounded-lg">
              {t('upgrade')}
            </button>
          </div>
        </div>

        {showAdd && (
          <div className="fixed inset-0 z-50 flex items-end justify-center">
            <div className="absolute inset-0 bg-foreground/40" onClick={() => setShowAdd(false)} />
            <div className="relative bg-card rounded-t-3xl w-full max-w-[430px] p-5 pb-8">
              <h3 className="text-foreground font-semibold mb-4">{t('addMember')}</h3>
              <div className="space-y-3">
                <input placeholder={t('name')} value={addForm.name}
                  onChange={e => setAddForm(p => ({ ...p, name: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
                <input placeholder={t('phone')} value={addForm.phone}
                  onChange={e => setAddForm(p => ({ ...p, phone: e.target.value }))}
                  className="w-full px-4 py-3 rounded-xl bg-muted border border-border text-sm outline-none" />
                <div>
                  <p className="text-xs text-muted-foreground mb-2">{t('role')}</p>
                  <div className="space-y-2">
                    {(Object.entries(roleConfig) as [Role, typeof roleConfig['admin']][]).map(([key, cfg]) => (
                      <button key={key} onClick={() => setAddForm(p => ({ ...p, role: key }))}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all ${
                          addForm.role === key ? 'border-accent bg-accent/5' : 'border-border bg-muted'
                        }`}>
                        <cfg.icon size={16} style={{ color: cfg.color }} />
                        <span className="text-sm">{language === 'am' ? cfg.labelAm : cfg.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
                <button onClick={() => setShowAdd(false)}
                  className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-medium">
                  {t('save')}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
