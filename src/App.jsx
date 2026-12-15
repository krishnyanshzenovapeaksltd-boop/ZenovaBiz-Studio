import React, { useState, useEffect, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  LayoutDashboard, FileText, Users, Settings, Plus, Trash2,
  Printer, Sparkles, CheckCircle2, Cloud, HardDrive,
  RefreshCw, Package, Layers, FileCheck2, ShieldAlert,
  ArrowRight, ChevronRight, Upload, Lock, LogOut, Building2, Key, Copy, MailCheck
} from 'lucide-react';

const CURRENCIES = {
  NGN: { symbol: '₦', label: 'NGN (₦)' },
  USD: { symbol: '$', label: 'USD ($)' },
  GBP: { symbol: '£', label: 'GBP (£)' },
  EUR: { symbol: '€', label: 'EUR (€)' },
};

const PLAN_LIMITS = {
  'Free Trial': { maxInvoices: 5, maxPlans: 1, erpEnabled: false, ermEnabled: false, apiEnabled: false, label: 'Free Trial (5 Invoices, 1 AI Plan)' },
  Starter: { maxInvoices: 50, maxPlans: 0, erpEnabled: false, ermEnabled: false, apiEnabled: false, label: 'Starter (₦5,000/mo)' },
  Growth: { maxInvoices: Infinity, maxPlans: 5, erpEnabled: true, ermEnabled: false, apiEnabled: false, label: 'Growth (₦12,500/mo)' },
  Enterprise: { maxInvoices: Infinity, maxPlans: Infinity, erpEnabled: true, ermEnabled: true, apiEnabled: true, label: 'Enterprise (₦25,000/mo)' },
  'Enterprise (Parent)': { maxInvoices: Infinity, maxPlans: Infinity, erpEnabled: true, ermEnabled: true, apiEnabled: true, label: 'Enterprise Parent HQ' },
};

const formatMoney = (amount, currency = 'NGN') => {
  const sym = CURRENCIES[currency]?.symbol || '₦';
  const num = Number(amount) || 0;
  return `${sym}${num.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const SUPER_ADMIN_EMAIL = 'info@krishnyanshzenovapeaks.com';

const DEFAULT_PRIMARY_TENANT = {
  id: 'tenant-zenova-hq',
  ownerEmail: SUPER_ADMIN_EMAIL,
  legalName: 'KRISHNYANSH ZENOVA PEAKS LTD',
  tradingName: 'ZENOVA PEAK TECH HUB',
  rcNumber: 'RC-9810296',
  tin: '',
  email: SUPER_ADMIN_EMAIL,
  phone: '',
  address: 'Lagos, Nigeria',
  bankName: '',
  accountName: 'KRISHNYANSH ZENOVA PEAKS LTD',
  accountNumber: '',
  defaultCurrency: 'NGN',
  vatRate: 7.5,
  watermarkText: 'KRISHNYANSH ZENOVA PEAKS LTD',
  watermarkEnabled: true,
  logoUrl: '/logo.png',
  stampUrl: '/stamp.png',
  planTier: 'Enterprise (Parent)',
  subscriptionStatus: 'Active',
};

const createBlankClientTenant = (email, companyName = '', rcNumber = '') => {
  const cleanEmail = email.trim().toLowerCase();
  const legal = (companyName || cleanEmail.split('@')[0]).toUpperCase();
  return {
    id: `tenant-${cleanEmail.replace(/[^a-z0-9]/g, '-')}`,
    ownerEmail: cleanEmail,
    legalName: legal,
    tradingName: companyName || legal,
    rcNumber: rcNumber || '',
    tin: '',
    email: cleanEmail,
    phone: '',
    address: '',
    bankName: '',
    accountName: legal,
    accountNumber: '',
    defaultCurrency: 'NGN',
    vatRate: 7.5,
    watermarkText: legal,
    watermarkEnabled: true,
    logoUrl: '',
    stampUrl: '',
    planTier: 'Free Trial',
    subscriptionStatus: 'Active',
  };
};

const emptyTenantScopedData = () => ({
  clients: [],
  catalog: [],
  quotes: [],
  invoices: [],
  plans: [],
  expenses: [],
  risks: [],
  compliance: [],
  apiKeys: [],
});

export default function App() {
  const [sbConfig, setSbConfig] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('zbs_prod_sb_config')) || {
        url: import.meta.env?.VITE_SUPABASE_URL || '',
        anonKey: import.meta.env?.VITE_SUPABASE_ANON_KEY || '',
        connected: Boolean(import.meta.env?.VITE_SUPABASE_URL && import.meta.env?.VITE_SUPABASE_ANON_KEY),
      };
    } catch {
      return { url: '', anonKey: '', connected: false };
    }
  });
  const [showCloudModal, setShowCloudModal] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const supabase = useMemo(() => {
    if (sbConfig.connected && sbConfig.url && sbConfig.anonKey) {
      return createClient(sbConfig.url, sbConfig.anonKey);
    }
    return null;
  }, [sbConfig]);

  const [authUser, setAuthUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('zbs_auth_session')) || null;
    } catch {
      return null;
    }
  });
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup' | 'verify_otp'
  const [authLoading, setAuthLoading] = useState(false);
  const [otpCode, setOtpCode] = useState('');
  const [pendingSignupMeta, setPendingSignupMeta] = useState(null);
  const [authForm, setAuthForm] = useState({
    email: '',
    password: '',
    companyName: '',
    rcNumber: '',
  });

  const [tenants, setTenants] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('zbs_prod_tenants'));
      if (saved?.length) return saved;
      return [DEFAULT_PRIMARY_TENANT];
    } catch {
      return [DEFAULT_PRIMARY_TENANT];
    }
  });

  const [activeTenantId, setActiveTenantId] = useState(() => localStorage.getItem('zbs_prod_active_tenant') || '');
  const [showNewTenantModal, setShowNewTenantModal] = useState(false);
  const [newTenantForm, setNewTenantForm] = useState({
    legalName: '', tradingName: '', rcNumber: '', email: '', address: '', defaultCurrency: 'NGN', planTier: 'Growth',
  });

  const [store, setStore] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('zbs_prod_store')) || {};
    } catch {
      return {};
    }
  });

  const isSuperAdmin = authUser?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

  // STRICT ISOLATION: Non-super-admin users ONLY see their own tenant workspace, NEVER Parent HQ or other companies
  const visibleTenants = useMemo(() => {
    if (!authUser) return [];
    if (isSuperAdmin) return tenants;
    const cleanEmail = authUser.email.toLowerCase();
    return tenants.filter(
      (t) =>
        t.id !== DEFAULT_PRIMARY_TENANT.id &&
        (t.ownerEmail?.toLowerCase() === cleanEmail || t.email?.toLowerCase() === cleanEmail)
    );
  }, [tenants, authUser, isSuperAdmin]);

  const activeTenant = useMemo(() => {
    if (!authUser) return DEFAULT_PRIMARY_TENANT;
    if (isSuperAdmin) {
      return tenants.find((t) => t.id === activeTenantId) || tenants.find((t) => t.id === DEFAULT_PRIMARY_TENANT.id) || tenants[0];
    }
    if (visibleTenants.length > 0) {
      return visibleTenants.find((t) => t.id === activeTenantId) || visibleTenants[0];
    }
    return createBlankClientTenant(authUser.email);
  }, [visibleTenants, tenants, activeTenantId, authUser, isSuperAdmin]);

  const activeLimits = useMemo(
    () => PLAN_LIMITS[activeTenant.planTier] || PLAN_LIMITS.Enterprise,
    [activeTenant.planTier]
  );

  // Scoped strictly by activeTenant.id — brand new client gets completely empty arrays
  const tenantData = useMemo(
    () => ({ ...emptyTenantScopedData(), ...(store[activeTenant.id] || {}) }),
    [store, activeTenant.id]
  );

  const updateTenantData = (updater) => {
    const tid = activeTenant.id;
    setStore((prev) => {
      const current = { ...emptyTenantScopedData(), ...(prev[tid] || {}) };
      const updated = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
      return { ...prev, [tid]: updated };
    });
  };

  useEffect(() => {
    localStorage.setItem('zbs_prod_tenants', JSON.stringify(tenants));
    if (activeTenantId) localStorage.setItem('zbs_prod_active_tenant', activeTenantId);
    localStorage.setItem('zbs_prod_store', JSON.stringify(store));
  }, [tenants, activeTenantId, store]);

  // Ensure logged-in user always has their isolated tenant record initialized
  const ensureUserTenantInitialized = async (userEmail, companyName = '', rcNumber = '') => {
    const cleanEmail = userEmail.trim().toLowerCase();
    if (cleanEmail === SUPER_ADMIN_EMAIL.toLowerCase()) {
      setTenants((prev) => (prev.some((t) => t.id === DEFAULT_PRIMARY_TENANT.id) ? prev : [DEFAULT_PRIMARY_TENANT, ...prev]));
      setActiveTenantId(DEFAULT_PRIMARY_TENANT.id);
      return DEFAULT_PRIMARY_TENANT.id;
    }

    let targetId = '';
    setTenants((prev) => {
      const existing = prev.find(
        (t) => t.id !== DEFAULT_PRIMARY_TENANT.id && (t.ownerEmail?.toLowerCase() === cleanEmail || t.email?.toLowerCase() === cleanEmail)
      );
      if (existing) {
        targetId = existing.id;
        return prev;
      }
      const fresh = createBlankClientTenant(cleanEmail, companyName, rcNumber);
      targetId = fresh.id;
      return [...prev, fresh];
    });

    if (targetId) {
      setStore((prev) => (prev[targetId] ? prev : { ...prev, [targetId]: emptyTenantScopedData() }));
      setActiveTenantId(targetId);
    }
    return targetId;
  };

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(async ({ data }) => {
      if (data?.session?.user && data.session.user.email_confirmed_at) {
        const sessionUser = { id: data.session.user.id, email: data.session.user.email };
        setAuthUser(sessionUser);
        localStorage.setItem('zbs_auth_session', JSON.stringify(sessionUser));
        await ensureUserTenantInitialized(sessionUser.email);
      }
    });
  }, [supabase]);

  const syncFromSupabase = async () => {
    if (!supabase || !authUser) return;
    setSyncing(true);
    try {
      const tid = activeTenant.id;
      // Load tenant profile from Supabase if stored
      const { data: dbTenants } = await supabase
        .from('tenants')
        .select('*')
        .eq(isSuperAdmin ? 'status' : 'email', isSuperAdmin ? 'Active' : authUser.email.toLowerCase());

      if (dbTenants?.length) {
        setTenants((prev) => {
          const map = new Map(prev.map((t) => [t.id, t]));
          dbTenants.forEach((row) => {
            const existing = map.get(row.id) || {};
            map.set(row.id, {
              ...existing,
              id: row.id,
              ownerEmail: row.email || existing.ownerEmail,
              legalName: row.legal_name || existing.legalName,
              tradingName: row.trading_name || existing.tradingName,
              rcNumber: row.rc_number || existing.rcNumber,
              tin: row.tin || existing.tin,
              email: row.email || existing.email,
              address: row.address || existing.address,
              defaultCurrency: row.default_currency || existing.defaultCurrency || 'NGN',
              vatRate: row.vat_rate ?? existing.vatRate ?? 7.5,
              watermarkText: row.watermark_text || row.legal_name || existing.watermarkText,
              logoUrl: row.logo_url || existing.logoUrl || '',
              stampUrl: row.stamp_url || existing.stampUrl || '',
              planTier: row.plan_tier || existing.planTier || 'Free Trial',
            });
          });
          return Array.from(map.values());
        });
      }

      const [cRes, catRes, qRes, iRes, pRes, eRes, rRes, compRes] = await Promise.all([
        supabase.from('clients').select('*').eq('tenant_id', tid),
        supabase.from('erp_catalog').select('*').eq('tenant_id', tid),
        supabase.from('quotes').select('*').eq('tenant_id', tid),
        supabase.from('invoices').select('*').eq('tenant_id', tid),
        supabase.from('business_plans').select('*').eq('tenant_id', tid),
        supabase.from('erp_expenses').select('*').eq('tenant_id', tid),
        supabase.from('erm_risks').select('*').eq('tenant_id', tid),
        supabase.from('erm_compliance').select('*').eq('tenant_id', tid),
      ]);

      // Replace active tenant's data strictly with DB rows for THAT tenant_id only
      setStore((prev) => ({
        ...prev,
        [tid]: {
          clients: (cRes.data || []).map((r) => ({
            id: r.id, name: r.name, company: r.company, rcOrTin: r.rc_or_tin, email: r.email, phone: r.phone, address: r.address,
          })),
          catalog: (catRes.data || []).map((r) => ({
            id: r.id, sku: r.sku, name: r.name, itemType: r.item_type, category: r.category, unitCost: r.unit_cost, unitPrice: r.unit_price, stockQty: r.stock_qty, reorderLevel: r.reorder_level,
          })),
          quotes: (qRes.data || []).map((r) => ({
            id: r.id, quoteNumber: r.quote_number, clientCompany: r.client_snapshot?.company || '', clientName: r.client_snapshot?.name || '', clientEmail: r.client_snapshot?.email || '', clientAddress: r.client_snapshot?.address || '', currency: r.currency, issueDate: r.issue_date, validUntil: r.valid_until, scopeSummary: r.scope_summary, items: r.items || [], discount: r.discount, vatRate: r.vat_rate, totalAmount: r.total_amount, status: r.status,
          })),
          invoices: (iRes.data || []).map((r) => ({
            id: r.id, invoiceNumber: r.invoice_number, clientCompany: r.client_snapshot?.company || '', clientName: r.client_snapshot?.name || '', clientEmail: r.client_snapshot?.email || '', clientAddress: r.client_snapshot?.address || '', currency: r.currency, issueDate: r.issue_date, dueDate: r.due_date, items: r.items || [], discount: r.discount, vatRate: r.vat_rate, totalAmount: r.total_amount, paymentGateway: r.payment_gateway, paymentLink: r.payment_link, notes: r.notes, status: r.status,
          })),
          plans: (pRes.data || []).map((r) => ({
            id: r.id, businessName: r.business_name, industry: r.industry, location: r.location, currency: r.currency, fundingGoal: r.funding_goal, sections: r.sections || {}, financials: r.financials || [],
          })),
          expenses: (eRes.data || []).map((r) => ({
            id: r.id, expenseDate: r.expense_date, category: r.category, vendor: r.vendor, description: r.description, amount: r.amount,
          })),
          risks: (rRes.data || []).map((r) => ({
            id: r.id, title: r.title, category: r.category, likelihood: r.likelihood, impact: r.impact, mitigationPlan: r.mitigation_plan, owner: r.owner, status: r.status,
          })),
          compliance: (compRes.data || []).map((r) => ({
            id: r.id, authority: r.authority, obligation: r.obligation, dueDate: r.due_date, status: r.status,
          })),
          apiKeys: prev[tid]?.apiKeys || [],
        },
      }));
    } catch (err) {
      console.error('Supabase sync error:', err);
    } finally {
      setSyncing(false);
    }
  };

  useEffect(() => {
    if (supabase && authUser && activeTenant?.id) {
      syncFromSupabase();
    }
  }, [supabase, activeTenant.id, authUser]);

  const [activeTab, setActiveTab] = useState('dashboard');
  const [toast, setToast] = useState(null);
  const showToast = (msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  // Persist tenant profile changes directly to Supabase so company details never clash across logins/devices
  const persistTenantProfile = async (updatedTenant) => {
    setTenants((ts) => ts.map((t) => (t.id === updatedTenant.id ? updatedTenant : t)));
    if (supabase) {
      await supabase.from('tenants').upsert({
        id: updatedTenant.id,
        legal_name: updatedTenant.legalName,
        trading_name: updatedTenant.tradingName,
        rc_number: updatedTenant.rcNumber,
        tin: updatedTenant.tin,
        email: updatedTenant.email,
        address: updatedTenant.address,
        default_currency: updatedTenant.defaultCurrency,
        vat_rate: updatedTenant.vatRate,
        watermark_text: updatedTenant.watermarkText,
        logo_url: updatedTenant.logoUrl,
        stamp_url: updatedTenant.stampUrl,
        plan_tier: updatedTenant.planTier,
        status: 'Active',
      });
    }
  };

  const handleSaaSAuth = async (e) => {
    e.preventDefault();
    const cleanEmail = authForm.email.trim().toLowerCase();
    if (!cleanEmail || !authForm.password) return;
    setAuthLoading(true);
    try {
      if (!supabase) {
        showToast('Connect Supabase DB first to enable verified SaaS signup & login.', 'error');
        setAuthLoading(false);
        return;
      }

      if (authMode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password: authForm.password,
          options: {
            emailRedirectTo: window.location.origin,
            data: {
              company_name: authForm.companyName,
              rc_number: authForm.rcNumber,
            },
          },
        });

        if (error) {
          showToast(error.message, 'error');
          setAuthLoading(false);
          return;
        }

        // Enforce verification: if Supabase did not return an active verified session, require email/OTP verification before entering dashboard
        if (!data?.session) {
          setPendingSignupMeta({
            email: cleanEmail,
            companyName: authForm.companyName,
            rcNumber: authForm.rcNumber,
          });
          setAuthMode('verify_otp');
          showToast(`Verification email & code sent to ${cleanEmail}. Verify before signing in.`);
          setAuthLoading(false);
          return;
        }

        // Only if email confirmation is disabled in Supabase project settings
        const tid = await ensureUserTenantInitialized(cleanEmail, authForm.companyName, authForm.rcNumber);
        const freshTenant = createBlankClientTenant(cleanEmail, authForm.companyName, authForm.rcNumber);
        await persistTenantProfile({ ...freshTenant, id: tid });

        const sessionUser = { id: data.user.id, email: cleanEmail };
        setAuthUser(sessionUser);
        localStorage.setItem('zbs_auth_session', JSON.stringify(sessionUser));
        showToast(`Workspace created for ${freshTenant.legalName}`);
      } else {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password: authForm.password,
        });

        if (error) {
          if (error.message.toLowerCase().includes('email not confirmed')) {
            setPendingSignupMeta({ email: cleanEmail, companyName: '', rcNumber: '' });
            setAuthMode('verify_otp');
            showToast('Email not verified yet. Enter the verification code sent to your email.', 'error');
          } else {
            showToast(error.message, 'error');
          }
          setAuthLoading(false);
          return;
        }

        if (data?.user) {
          const metaCompany = data.user.user_metadata?.company_name || '';
          const metaRc = data.user.user_metadata?.rc_number || '';
          await ensureUserTenantInitialized(cleanEmail, metaCompany, metaRc);
          const sessionUser = { id: data.user.id, email: cleanEmail };
          setAuthUser(sessionUser);
          localStorage.setItem('zbs_auth_session', JSON.stringify(sessionUser));
          setActiveTab('dashboard');
          showToast('Signed in securely');
        }
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleVerifySignupOtp = async (e) => {
    e.preventDefault();
    if (!supabase || !pendingSignupMeta?.email || !otpCode.trim()) return;
    setAuthLoading(true);
    try {
      const { data, error } = await supabase.auth.verifyOtp({
        email: pendingSignupMeta.email,
        token: otpCode.trim(),
        type: 'signup',
      });
      if (error) {
        showToast(error.message, 'error');
        setAuthLoading(false);
        return;
      }
      if (data?.user) {
        const tid = await ensureUserTenantInitialized(
          pendingSignupMeta.email,
          pendingSignupMeta.companyName,
          pendingSignupMeta.rcNumber
        );
        const freshTenant = createBlankClientTenant(
          pendingSignupMeta.email,
          pendingSignupMeta.companyName,
          pendingSignupMeta.rcNumber
        );
        await persistTenantProfile({ ...freshTenant, id: tid });

        const sessionUser = { id: data.user.id, email: pendingSignupMeta.email };
        setAuthUser(sessionUser);
        localStorage.setItem('zbs_auth_session', JSON.stringify(sessionUser));
        setAuthMode('login');
        setOtpCode('');
        showToast('Email verified! Welcome to your workspace.');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!supabase || !pendingSignupMeta?.email) return;
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: pendingSignupMeta.email,
    });
    if (error) showToast(error.message, 'error');
    else showToast(`Verification email resent to ${pendingSignupMeta.email}`);
  };

  const handleLogout = async () => {
    if (supabase) await supabase.auth.signOut();
    setAuthUser(null);
    setActiveTenantId('');
    localStorage.removeItem('zbs_auth_session');
    localStorage.removeItem('zbs_prod_active_tenant');
    setActiveTab('dashboard');
  };

  const handleBrandImageUpload = (field, file) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Please upload an image smaller than 2 MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      const updated = { ...activeTenant, [field]: dataUrl };
      await persistTenantProfile(updated);
      showToast(field === 'logoUrl' ? 'Company logo & background watermark updated' : 'Official stamp updated');
    };
    reader.readAsDataURL(file);
  };

  const nextQuoteNum = `QT-${new Date().getFullYear()}-${String(tenantData.quotes.length + 1).padStart(3, '0')}`;
  const [quoteForm, setQuoteForm] = useState({
    quoteNumber: nextQuoteNum,
    clientId: '',
    clientName: '',
    clientCompany: '',
    clientEmail: '',
    clientAddress: '',
    currency: activeTenant.defaultCurrency,
    issueDate: new Date().toISOString().split('T')[0],
    validUntil: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    scopeSummary: '',
    items: [{ id: 'qi-1', catalogId: '', description: '', qty: 1, rate: 0 }],
    discount: 0,
    vatRate: activeTenant.vatRate,
  });
  const [aiQuoteLoading, setAiQuoteLoading] = useState(false);

  const nextInvNum = `INV-${new Date().getFullYear()}-${String(tenantData.invoices.length + 1).padStart(3, '0')}`;
  const [invForm, setInvForm] = useState({
    invoiceNumber: nextInvNum,
    quoteId: null,
    clientId: '',
    clientName: '',
    clientCompany: '',
    clientEmail: '',
    clientAddress: '',
    currency: activeTenant.defaultCurrency,
    issueDate: new Date().toISOString().split('T')[0],
    dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    items: [{ id: 'ii-1', catalogId: '', description: '', qty: 1, rate: 0 }],
    discount: 0,
    vatRate: activeTenant.vatRate,
    paymentGateway: 'Direct Bank Transfer',
    paymentLink: '',
    bankName: activeTenant.bankName || '',
    accountName: activeTenant.accountName || activeTenant.legalName,
    accountNumber: activeTenant.accountNumber || '',
    notes: 'Payment due within 7 days. Please quote the invoice number on bank transfers.',
    status: 'Pending',
  });

  // Reset form defaults cleanly whenever activeTenant changes so one company's bank details never leak into another
  useEffect(() => {
    setQuoteForm({
      quoteNumber: `QT-${new Date().getFullYear()}-${String(tenantData.quotes.length + 1).padStart(3, '0')}`,
      clientId: '',
      clientName: '',
      clientCompany: '',
      clientEmail: '',
      clientAddress: '',
      currency: activeTenant.defaultCurrency || 'NGN',
      issueDate: new Date().toISOString().split('T')[0],
      validUntil: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      scopeSummary: '',
      items: [{ id: 'qi-1', catalogId: '', description: '', qty: 1, rate: 0 }],
      discount: 0,
      vatRate: activeTenant.vatRate ?? 7.5,
    });
    setInvForm({
      invoiceNumber: `INV-${new Date().getFullYear()}-${String(tenantData.invoices.length + 1).padStart(3, '0')}`,
      quoteId: null,
      clientId: '',
      clientName: '',
      clientCompany: '',
      clientEmail: '',
      clientAddress: '',
      currency: activeTenant.defaultCurrency || 'NGN',
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      items: [{ id: 'ii-1', catalogId: '', description: '', qty: 1, rate: 0 }],
      discount: 0,
      vatRate: activeTenant.vatRate ?? 7.5,
      paymentGateway: 'Direct Bank Transfer',
      paymentLink: '',
      bankName: activeTenant.bankName || '',
      accountName: activeTenant.accountName || activeTenant.legalName,
      accountNumber: activeTenant.accountNumber || '',
      notes: 'Payment due within 7 days. Please quote the invoice number on bank transfers.',
      status: 'Pending',
    });
    setActivePlan(null);
  }, [activeTenant.id]);

  const [planIntake, setPlanIntake] = useState({
    clientId: '',
    businessName: '',
    industry: '',
    location: 'Lagos, Nigeria',
    currency: activeTenant.defaultCurrency,
    fundingGoal: '',
    summary: '',
  });
  const [activePlan, setActivePlan] = useState(null);
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [planViewMode, setPlanViewMode] = useState('edit');

  const [catalogForm, setCatalogForm] = useState({
    sku: '', name: '', itemType: 'Service', category: '', unitCost: '', unitPrice: '', stockQty: '0', reorderLevel: '5',
  });
  const [expenseForm, setExpenseForm] = useState({
    expenseDate: new Date().toISOString().split('T')[0], category: 'Operations', vendor: '', description: '', amount: '',
  });
  const [riskForm, setRiskForm] = useState({
    title: '', category: 'Operational', likelihood: 3, impact: 3, mitigationPlan: '', owner: '',
  });
  const [complianceForm, setComplianceForm] = useState({
    authority: 'CAC', obligation: '', dueDate: '', status: 'Pending',
  });
  const [newClient, setNewClient] = useState({
    name: '', company: '', rcOrTin: '', email: '', phone: '', address: '',
  });
  const [newApiKeyLabel, setNewApiKeyLabel] = useState('');

  const calcTotals = (items, discount, vatRate) => {
    const subtotal = items.reduce((s, i) => s + (Number(i.qty) || 0) * (Number(i.rate) || 0), 0);
    const taxable = Math.max(0, subtotal - (Number(discount) || 0));
    const vatAmount = taxable * ((Number(vatRate) || 0) / 100);
    return { subtotal, taxable, vatAmount, total: taxable + vatAmount };
  };

  const quoteTotals = calcTotals(quoteForm.items, quoteForm.discount, quoteForm.vatRate);
  const invTotals = calcTotals(invForm.items, invForm.discount, invForm.vatRate);

  const kpis = useMemo(() => {
    const paidRev = tenantData.invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + Number(i.totalAmount || 0), 0);
    const pendingRev = tenantData.invoices.filter((i) => i.status !== 'Paid').reduce((s, i) => s + Number(i.totalAmount || 0), 0);
    const openQuotesVal = tenantData.quotes.filter((q) => q.status !== 'Converted').reduce((s, q) => s + Number(q.totalAmount || 0), 0);
    const totalExpenses = tenantData.expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const netProfit = paidRev - totalExpenses;
    const highRisks = tenantData.risks.filter((r) => Number(r.likelihood) * Number(r.impact) >= 15 && r.status !== 'Closed').length;
    const lowStock = tenantData.catalog.filter((c) => c.itemType === 'Product' && Number(c.stockQty) <= Number(c.reorderLevel)).length;
    return { paidRev, pendingRev, openQuotesVal, totalExpenses, netProfit, highRisks, lowStock };
  }, [tenantData]);

  const DocumentWatermark = () => {
    if (!activeTenant.watermarkEnabled) return null;
    if (activeTenant.logoUrl) {
      return (
        <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center z-0">
          <img
            src={activeTenant.logoUrl}
            alt="Watermark"
            className="w-72 h-72 object-contain opacity-[0.07]"
          />
        </div>
      );
    }
    return (
      <div className="pointer-events-none select-none absolute inset-0 flex items-center justify-center opacity-[0.05] -rotate-30 text-3xl font-black tracking-widest text-slate-900 text-center z-0">
        {activeTenant.watermarkText || activeTenant.legalName}
      </div>
    );
  };

  const handleCreateTenant = async (e) => {
    e.preventDefault();
    if (!newTenantForm.legalName) return;
    const created = {
      ...createBlankClientTenant(newTenantForm.email, newTenantForm.legalName, newTenantForm.rcNumber),
      tradingName: newTenantForm.tradingName || newTenantForm.legalName,
      address: newTenantForm.address,
      defaultCurrency: newTenantForm.defaultCurrency,
      planTier: newTenantForm.planTier,
    };
    setTenants((prev) => [...prev, created]);
    setStore((prev) => ({ ...prev, [created.id]: emptyTenantScopedData() }));
    await persistTenantProfile(created);
    setActiveTenantId(created.id);
    setShowNewTenantModal(false);
    setNewTenantForm({ legalName: '', tradingName: '', rcNumber: '', email: '', address: '', defaultCurrency: 'NGN', planTier: 'Growth' });
    showToast(`SaaS Workspace "${created.legalName}" provisioned (${created.planTier})`);
  };

  const handleGenerateAiQuoteScope = async () => {
    const servicesSummary = quoteForm.items.map((i) => i.description).filter(Boolean).join(', ');
    if (!servicesSummary) {
      showToast('Add at least one line item before generating AI Scope of Work.', 'error');
      return;
    }
    setAiQuoteLoading(true);
    try {
      if (supabase) {
        const { data, error } = await supabase.functions.invoke('generate-ai-document', {
          body: { mode: 'quote_scope', payload: { clientCompany: quoteForm.clientCompany || quoteForm.clientName || 'Client', servicesSummary } },
        });
        if (!error && data?.result) {
          setQuoteForm((p) => ({ ...p, scopeSummary: data.result }));
          showToast('AI Scope of Work generated');
          setAiQuoteLoading(false);
          return;
        }
      }
      const clientLabel = quoteForm.clientCompany || quoteForm.clientName || 'the Client';
      const generated = `1. Project Objective & Deliverables: ${activeTenant.legalName} will execute and deliver ${servicesSummary} tailored for ${clientLabel}.\n2. Implementation & Quality Assurance: All deliverables undergo structured staging, brand alignment review, and administrative handover.\n3. Commercial Validity: This proposal remains valid until ${quoteForm.validUntil} and converts directly into an official tax invoice upon acceptance.`;
      setQuoteForm((p) => ({ ...p, scopeSummary: generated }));
      showToast('Scope of Work generated');
    } finally {
      setAiQuoteLoading(false);
    }
  };

  const handleSaveQuote = async () => {
    if (!quoteForm.clientCompany && !quoteForm.clientName) {
      showToast('Enter Client Name or Client Company before saving quote.', 'error');
      return;
    }
    const record = {
      id: `qt-${Date.now()}`,
      quoteNumber: quoteForm.quoteNumber,
      clientCompany: quoteForm.clientCompany || quoteForm.clientName,
      clientName: quoteForm.clientName,
      clientEmail: quoteForm.clientEmail,
      clientAddress: quoteForm.clientAddress,
      currency: quoteForm.currency,
      issueDate: quoteForm.issueDate,
      validUntil: quoteForm.validUntil,
      scopeSummary: quoteForm.scopeSummary,
      items: quoteForm.items,
      discount: Number(quoteForm.discount) || 0,
      vatRate: Number(quoteForm.vatRate) || 0,
      totalAmount: quoteTotals.total,
      status: 'Sent',
    };
    updateTenantData((curr) => ({ ...curr, quotes: [record, ...curr.quotes] }));
    if (supabase) {
      await supabase.from('quotes').insert({
        tenant_id: activeTenant.id,
        quote_number: record.quoteNumber,
        client_snapshot: { company: record.clientCompany, name: record.clientName, email: record.clientEmail, address: record.clientAddress },
        currency: record.currency,
        issue_date: record.issueDate,
        valid_until: record.validUntil,
        scope_summary: record.scopeSummary,
        items: record.items,
        discount: record.discount,
        vat_rate: record.vatRate,
        total_amount: record.totalAmount,
        status: record.status,
      });
    }
    showToast(`Quote ${record.quoteNumber} saved`);
  };

  const handleConvertQuoteToInvoice = (quote) => {
    setInvForm({
      invoiceNumber: `INV-${new Date().getFullYear()}-${String(tenantData.invoices.length + 1).padStart(3, '0')}`,
      quoteId: quote.id,
      clientId: '',
      clientName: quote.clientName || '',
      clientCompany: quote.clientCompany,
      clientEmail: quote.clientEmail || '',
      clientAddress: quote.clientAddress || '',
      currency: quote.currency,
      issueDate: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      items: quote.items.map((i, idx) => ({ ...i, id: `conv-${idx}-${Date.now()}` })),
      discount: quote.discount,
      vatRate: quote.vatRate,
      paymentGateway: 'Direct Bank Transfer',
      paymentLink: '',
      bankName: activeTenant.bankName || '',
      accountName: activeTenant.accountName || activeTenant.legalName,
      accountNumber: activeTenant.accountNumber || '',
      notes: `Converted from Approved Quote ${quote.quoteNumber}.`,
      status: 'Pending',
    });
    updateTenantData((curr) => ({
      ...curr,
      quotes: curr.quotes.map((q) => (q.id === quote.id ? { ...q, status: 'Converted' } : q)),
    }));
    setActiveTab('invoices');
    showToast(`Quote ${quote.quoteNumber} loaded into Invoice Builder`);
  };

  const handleSaveInvoice = async () => {
    if (tenantData.invoices.length >= activeLimits.maxInvoices) {
      showToast(`Plan limit reached (${activeLimits.maxInvoices} invoices on ${activeTenant.planTier}). Upgrade to Growth or Enterprise for unlimited invoices.`, 'error');
      return;
    }
    if (!invForm.clientCompany && !invForm.clientName) {
      showToast('Enter Client Name or Client Company before saving invoice.', 'error');
      return;
    }
    if (invForm.bankName || invForm.accountNumber) {
      await persistTenantProfile({
        ...activeTenant,
        bankName: invForm.bankName || activeTenant.bankName,
        accountName: invForm.accountName || activeTenant.accountName,
        accountNumber: invForm.accountNumber || activeTenant.accountNumber,
      });
    }

    const record = {
      id: `inv-${Date.now()}`,
      invoiceNumber: invForm.invoiceNumber,
      quoteId: invForm.quoteId,
      clientCompany: invForm.clientCompany || invForm.clientName,
      clientName: invForm.clientName,
      clientEmail: invForm.clientEmail,
      clientAddress: invForm.clientAddress,
      currency: invForm.currency,
      issueDate: invForm.issueDate,
      dueDate: invForm.dueDate,
      items: invForm.items,
      discount: Number(invForm.discount) || 0,
      vatRate: Number(invForm.vatRate) || 0,
      totalAmount: invTotals.total,
      paymentGateway: invForm.paymentGateway,
      paymentLink: invForm.paymentLink,
      bankName: invForm.bankName,
      accountName: invForm.accountName,
      accountNumber: invForm.accountNumber,
      notes: invForm.notes,
      status: invForm.status,
    };

    const updatedCatalog = tenantData.catalog.map((catItem) => {
      const matchedLine = invForm.items.find((li) => li.catalogId === catItem.id);
      if (matchedLine && catItem.itemType === 'Product') {
        return { ...catItem, stockQty: Math.max(0, Number(catItem.stockQty) - Number(matchedLine.qty || 0)) };
      }
      return catItem;
    });

    updateTenantData((curr) => ({
      ...curr,
      catalog: updatedCatalog,
      invoices: [record, ...curr.invoices],
    }));

    if (supabase) {
      await supabase.from('invoices').insert({
        tenant_id: activeTenant.id,
        invoice_number: record.invoiceNumber,
        client_snapshot: { company: record.clientCompany, name: record.clientName, email: record.clientEmail, address: record.clientAddress },
        currency: record.currency,
        issue_date: record.issueDate,
        due_date: record.dueDate,
        items: record.items,
        discount: record.discount,
        vat_rate: record.vatRate,
        total_amount: record.totalAmount,
        status: record.status,
        payment_gateway: record.paymentGateway,
        payment_link: record.paymentLink,
        notes: record.notes,
      });
    }
    showToast(`Invoice ${record.invoiceNumber} issued & saved`);
  };

  const handleGenerateBusinessPlan = async () => {
    if (tenantData.plans.length >= activeLimits.maxPlans) {
      showToast(`Plan limit reached (${activeLimits.maxPlans} AI Business Plans on ${activeTenant.planTier}). Upgrade to Enterprise for unlimited AI plans.`, 'error');
      return;
    }
    if (!planIntake.businessName || !planIntake.industry) {
      showToast('Enter Client Business Name and Industry.', 'error');
      return;
    }
    setIsGeneratingPlan(true);
    try {
      let generated = null;
      if (supabase) {
        const { data, error } = await supabase.functions.invoke('generate-ai-document', {
          body: { mode: 'business_plan', payload: planIntake },
        });
        if (!error && data?.result) generated = data.result;
      }

      if (!generated) {
        const baseRev = Number(planIntake.fundingGoal) > 0 ? Number(planIntake.fundingGoal) * 1.4 : 15000000;
        generated = {
          executiveSummary: `${planIntake.businessName} is an emerging ${planIntake.industry} enterprise operating in ${planIntake.location}. ${planIntake.summary || 'The company addresses high-demand market gaps through standardized operations, digital customer acquisition, and disciplined unit economics.'} Capital Requirement: ${formatMoney(planIntake.fundingGoal || 0, planIntake.currency)}.`,
          marketAnalysis: `Demand within the ${planIntake.industry} segment across ${planIntake.location} continues to expand as enterprise and retail buyers prioritize reliability, transparent pricing, and fast fulfillment.`,
          productsServices: `${planIntake.businessName} delivers core ${planIntake.industry} offerings structured around tiered customer packages, recurring service contracts, and strict quality control.`,
          marketingStrategy: `Customer acquisition combines local Google Business Profile visibility, targeted digital search campaigns, B2B referral partnerships, and automated WhatsApp/CRM follow-up funnels.`,
          operationsPlan: `Daily operations run on standardized SOPs, vendor SLAs, digital inventory/expense tracking, and statutory compliance with local regulatory authorities.`,
          financialNarrative: `Financial projections assume disciplined gross margins, controlled operating overhead, and positive net operating cash flow from Year 1 through Year 3.`,
          financials: [
            { year: 'Year 1', revenue: Math.round(baseRev), cogs: Math.round(baseRev * 0.42), opex: Math.round(baseRev * 0.30) },
            { year: 'Year 2', revenue: Math.round(baseRev * 1.55), cogs: Math.round(baseRev * 1.55 * 0.40), opex: Math.round(baseRev * 1.55 * 0.27) },
            { year: 'Year 3', revenue: Math.round(baseRev * 2.30), cogs: Math.round(baseRev * 2.30 * 0.38), opex: Math.round(baseRev * 2.30 * 0.24) },
          ],
        };
      }

      const planObj = {
        id: `bp-${Date.now()}`,
        businessName: planIntake.businessName,
        industry: planIntake.industry,
        location: planIntake.location,
        currency: planIntake.currency,
        fundingGoal: Number(planIntake.fundingGoal) || 0,
        createdAt: new Date().toISOString().split('T')[0],
        sections: {
          executiveSummary: generated.executiveSummary,
          marketAnalysis: generated.marketAnalysis,
          productsServices: generated.productsServices,
          marketingStrategy: generated.marketingStrategy,
          operationsPlan: generated.operationsPlan,
          financialNarrative: generated.financialNarrative,
        },
        financials: generated.financials,
      };

      setActivePlan(planObj);
      updateTenantData((curr) => ({ ...curr, plans: [planObj, ...curr.plans] }));
      showToast(`Business Plan generated for ${planObj.businessName}`);
    } finally {
      setIsGeneratingPlan(false);
    }
  };

  if (!authUser) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center p-4 font-sans">
        {toast && (
          <div className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 text-white ${toast.type === 'error' ? 'bg-rose-600' : 'bg-slate-800'}`}>
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{toast.msg}</span>
          </div>
        )}

        <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="bg-slate-900 p-6 text-white border-b border-slate-800">
            <div className="flex items-center gap-3">
              <img src="/logo.png" alt="ZenBiz Studio" className="w-11 h-11 rounded-xl bg-white p-1 object-contain" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
              <div>
                <h1 className="text-lg font-black tracking-tight">ZenBiz Studio</h1>
                <p className="text-xs text-indigo-400 font-medium">Enterprise SaaS • Invoices • AI Plans • ERP • ERM</p>
              </div>
            </div>
          </div>

          <div className="p-6 space-y-4">
            {authMode === 'verify_otp' ? (
              <form onSubmit={handleVerifySignupOtp} className="space-y-3 text-xs">
                <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200 text-indigo-900 space-y-1">
                  <div className="font-bold flex items-center gap-1.5 text-sm">
                    <MailCheck className="w-4 h-4 text-indigo-600" /> Verify Your Company Email
                  </div>
                  <p className="text-[11px] text-indigo-700">
                    We sent a verification link and 6-digit code to <span className="font-bold">{pendingSignupMeta?.email}</span>. Enter the code below (or click the link in your inbox, then sign in).
                  </p>
                </div>

                <div>
                  <label className="font-semibold text-slate-700 block mb-1">6-Digit Verification Code *</label>
                  <input
                    required
                    placeholder="e.g. 123456"
                    value={otpCode}
                    onChange={(e) => setOtpCode(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2.5 tracking-widest font-mono text-center text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold"
                >
                  {authLoading ? 'Verifying...' : 'Verify Email & Launch Workspace'}
                </button>

                <div className="flex items-center justify-between pt-1 text-[11px]">
                  <button type="button" onClick={handleResendVerification} className="text-indigo-600 font-semibold hover:underline">
                    Resend Code
                  </button>
                  <button type="button" onClick={() => setAuthMode('login')} className="text-slate-600 font-semibold hover:underline">
                    Back to Sign In →
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setAuthMode('login')}
                    className={`py-2 rounded-lg transition ${authMode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                  >
                    Workspace Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => setAuthMode('signup')}
                    className={`py-2 rounded-lg transition ${authMode === 'signup' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'}`}
                  >
                    New Company Signup
                  </button>
                </div>

                <form onSubmit={handleSaaSAuth} className="space-y-3 text-xs">
                  {authMode === 'signup' && (
                    <>
                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">Company / Business Name *</label>
                        <input
                          required
                          placeholder="e.g. Acme Global Ventures Ltd"
                          value={authForm.companyName}
                          onChange={(e) => setAuthForm({ ...authForm, companyName: e.target.value })}
                          className="w-full border border-slate-300 rounded-lg px-3 py-2.5"
                        />
                      </div>
                      <div>
                        <label className="font-semibold text-slate-700 block mb-1">RC / Registration Number (Optional)</label>
                        <input
                          placeholder="e.g. RC-1234567"
                          value={authForm.rcNumber}
                          onChange={(e) => setAuthForm({ ...authForm, rcNumber: e.target.value })}
                          className="w-full border border-slate-300 rounded-lg px-3 py-2.5"
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Work Email *</label>
                    <input
                      required
                      type="email"
                      placeholder="you@company.com"
                      value={authForm.email}
                      onChange={(e) => setAuthForm({ ...authForm, email: e.target.value })}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2.5"
                    />
                  </div>

                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Password *</label>
                    <input
                      required
                      type="password"
                      minLength={6}
                      placeholder="Minimum 6 characters"
                      value={authForm.password}
                      onChange={(e) => setAuthForm({ ...authForm, password: e.target.value })}
                      className="w-full border border-slate-300 rounded-lg px-3 py-2.5"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold flex items-center justify-center gap-2 mt-2"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    {authLoading ? 'Authenticating...' : authMode === 'login' ? 'Sign In to Workspace' : 'Send Verification & Create Workspace'}
                  </button>
                </form>
              </>
            )}

            <div className="text-[11px] text-slate-500 text-center pt-2 border-t border-slate-100">
              Powered by <span className="font-semibold text-slate-700">KRISHNYANSH ZENOVA PEAKS LTD</span> • Isolated Multi-Tenant Cloud
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex font-sans">
      <style>{`
        @media print {
          body * { visibility: hidden; }
          #printable-document, #printable-document * { visibility: visible; }
          #printable-document { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; border: none !important; }
        }
      `}</style>

      {toast && (
        <div className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 text-white ${toast.type === 'error' ? 'bg-rose-600' : 'bg-slate-900'}`}>
          <CheckCircle2 className="w-4 h-4 text-emerald-400" />
          <span>{toast.msg}</span>
        </div>
      )}

      <aside className="w-64 bg-slate-950 text-slate-200 flex flex-col shrink-0 border-r border-slate-800">
        <div className="p-5 border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            {activeTenant.logoUrl ? (
              <img src={activeTenant.logoUrl} alt="Logo" className="w-9 h-9 rounded-lg bg-white p-1 object-contain shrink-0" />
            ) : (
              <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white shrink-0">Z</div>
            )}
            <div>
              <div className="font-bold text-white text-sm tracking-tight">ZenBiz Studio</div>
              <div className="text-[11px] text-indigo-400 font-medium">{isSuperAdmin ? 'Super Admin Portal' : activeTenant.planTier}</div>
            </div>
          </div>

          <div className="mt-4">
            <label className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold block mb-1">Active Company Workspace</label>
            {isSuperAdmin ? (
              <>
                <select
                  value={activeTenant.id}
                  onChange={(e) => setActiveTenantId(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white font-medium focus:outline-none focus:border-indigo-500"
                >
                  {visibleTenants.map((t) => (
                    <option key={t.id} value={t.id}>{t.legalName} ({t.planTier})</option>
                  ))}
                </select>
                <button
                  onClick={() => setShowNewTenantModal(true)}
                  className="mt-2 w-full py-1.5 px-2.5 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/30 border border-indigo-500/30 text-indigo-300 text-xs font-medium flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Provision Client Tenant
                </button>
              </>
            ) : (
              <div className="w-full bg-slate-900 border border-slate-800 rounded-lg px-2.5 py-2 text-xs text-white font-semibold flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                <span className="truncate">{activeTenant.legalName}</span>
              </div>
            )}
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto text-xs font-medium">
          {[
            { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
            { id: 'quotes', label: 'Auto Quote Maker', icon: FileCheck2 },
            { id: 'invoices', label: 'Company Invoices', icon: FileText },
            { id: 'plans', label: 'AI Business Plan Studio', icon: Sparkles },
            { id: 'erp', label: 'ERP Catalog & Expenses', icon: Package },
            { id: 'erm', label: 'ERM Risk & Compliance', icon: ShieldAlert },
            { id: 'clients', label: 'Client CRM Directory', icon: Users },
            { id: 'developers', label: 'Developer API Keys', icon: Key },
            ...(isSuperAdmin ? [{ id: 'tenants', label: 'SaaS Reseller Admin', icon: Layers }] : []),
            { id: 'settings', label: 'Company & Brand Setup', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition ${
                  active ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800 space-y-2">
          <div className="text-[11px] text-slate-400 truncate px-1">{authUser.email}</div>
          {isSuperAdmin && (
            <button
              onClick={() => setShowCloudModal(true)}
              className={`w-full py-2 px-3 rounded-lg text-xs font-medium flex items-center justify-between border ${
                sbConfig.connected
                  ? 'bg-emerald-950/60 border-emerald-700/50 text-emerald-300'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-slate-500'
              }`}
            >
              <span className="flex items-center gap-2">
                {sbConfig.connected ? <Cloud className="w-3.5 h-3.5 text-emerald-400" /> : <HardDrive className="w-3.5 h-3.5 text-amber-400" />}
                {sbConfig.connected ? 'Supabase Cloud Live' : 'Connect Supabase DB'}
              </span>
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            onClick={handleLogout}
            className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-rose-950/50 border border-slate-800 text-slate-300 hover:text-rose-300 text-xs font-medium flex items-center justify-center gap-2"
          >
            <LogOut className="w-3.5 h-3.5" /> Sign Out
          </button>
        </div>
      </aside>

      <main className="flex-1 overflow-y-auto p-6 lg:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-6 border-b border-slate-200">
          <div className="flex items-center gap-3.5">
            {activeTenant.logoUrl && (
              <img
                src={activeTenant.logoUrl}
                alt={activeTenant.legalName}
                className="h-12 w-auto object-contain rounded-lg border border-slate-200 bg-white p-1"
              />
            )}
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">{activeTenant.legalName}</h1>
                {activeTenant.rcNumber && (
                  <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-200 text-slate-700 rounded">
                    {activeTenant.rcNumber}
                  </span>
                )}
                <span className="px-2 py-0.5 text-[11px] font-semibold bg-indigo-100 text-indigo-700 rounded">
                  {activeTenant.planTier}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                {activeTenant.tradingName ? `Trading as ${activeTenant.tradingName} • ` : ''}
                {activeTenant.address || 'Configure company address in Company & Brand Setup'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            {supabase && (
              <button onClick={syncFromSupabase} className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} /> Sync DB
              </button>
            )}
            <button onClick={() => setActiveTab('quotes')} className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50">
              + New Quote
            </button>
            <button onClick={() => setActiveTab('invoices')} className="px-3 py-2 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
              + New Invoice
            </button>
          </div>
        </div>

        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Paid Revenue</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{formatMoney(kpis.paidRev, activeTenant.defaultCurrency)}</div>
                <div className="text-[11px] text-emerald-600 mt-1">Net Operating Profit: {formatMoney(kpis.netProfit, activeTenant.defaultCurrency)}</div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Pending Receivables & Pipeline</div>
                <div className="text-2xl font-bold text-amber-600 mt-1">{formatMoney(kpis.pendingRev, activeTenant.defaultCurrency)}</div>
                <div className="text-[11px] text-slate-500 mt-1">Open Quotes: {formatMoney(kpis.openQuotesVal, activeTenant.defaultCurrency)}</div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500">ERP Operating Expenses</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{formatMoney(kpis.totalExpenses, activeTenant.defaultCurrency)}</div>
                <div className="text-[11px] text-slate-500 mt-1">{tenantData.catalog.length} Catalog SKUs • {kpis.lowStock} Low Stock</div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500">ERM Governance & Plans</div>
                <div className="text-2xl font-bold text-indigo-600 mt-1">{tenantData.plans.length} Plans</div>
                <div className="text-[11px] text-rose-600 mt-1">{kpis.highRisks} High Risks • {tenantData.compliance.filter((c) => c.status !== 'Compliant').length} Pending Filings</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-semibold text-sm text-slate-900">Recent Invoices</h2>
                <span className="text-xs text-slate-500">
                  {tenantData.invoices.length} {Number.isFinite(activeLimits.maxInvoices) ? `/ ${activeLimits.maxInvoices} limit` : 'total records'}
                </span>
              </div>
              {tenantData.invoices.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  No invoices issued yet for {activeTenant.legalName}. Create your first Quote or Invoice to populate live ledger metrics.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
                      <tr>
                        <th className="px-5 py-3">Invoice #</th>
                        <th className="px-5 py-3">Client</th>
                        <th className="px-5 py-3">Due Date</th>
                        <th className="px-5 py-3">Amount</th>
                        <th className="px-5 py-3">Status</th>
                        <th className="px-5 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tenantData.invoices.map((inv) => (
                        <tr key={inv.id} className="hover:bg-slate-50">
                          <td className="px-5 py-3 font-semibold">{inv.invoiceNumber}</td>
                          <td className="px-5 py-3">
                            <div className="font-semibold">{inv.clientCompany}</div>
                            {inv.clientName && <div className="text-[11px] text-slate-500">Attn: {inv.clientName}</div>}
                          </td>
                          <td className="px-5 py-3">{inv.dueDate}</td>
                          <td className="px-5 py-3 font-semibold">{formatMoney(inv.totalAmount, inv.currency)}</td>
                          <td className="px-5 py-3">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                              inv.status === 'Paid' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'
                            }`}>
                              {inv.status}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              onClick={() => {
                                updateTenantData((c) => ({
                                  ...c,
                                  invoices: c.invoices.map((x) =>
                                    x.id === inv.id ? { ...x, status: x.status === 'Paid' ? 'Pending' : 'Paid' } : x
                                  ),
                                }));
                              }}
                              className="text-indigo-600 hover:underline font-medium"
                            >
                              Toggle Paid
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'quotes' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">Auto Quote & Proposal Builder</h2>
                <button
                  onClick={handleGenerateAiQuoteScope}
                  disabled={aiQuoteLoading}
                  className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-indigo-100"
                >
                  <Sparkles className="w-3.5 h-3.5" /> {aiQuoteLoading ? 'Drafting...' : 'AI Draft Scope'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Quote Number</label>
                  <input value={quoteForm.quoteNumber} onChange={(e) => setQuoteForm({ ...quoteForm, quoteNumber: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Auto-Fill from CRM</label>
                  <select
                    value={quoteForm.clientId}
                    onChange={(e) => {
                      const c = tenantData.clients.find((x) => x.id === e.target.value);
                      if (c) setQuoteForm({ ...quoteForm, clientId: c.id, clientCompany: c.company, clientName: c.name, clientEmail: c.email, clientAddress: c.address });
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  >
                    <option value="">-- Select Saved Client --</option>
                    {tenantData.clients.map((c) => <option key={c.id} value={c.id}>{c.company} {c.name ? `(${c.name})` : ''}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Client Contact Name *</label>
                  <input value={quoteForm.clientName} onChange={(e) => setQuoteForm({ ...quoteForm, clientName: e.target.value })} placeholder="e.g. Mr. Wilson Okpubigho" className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Client Company Name</label>
                  <input value={quoteForm.clientCompany} onChange={(e) => setQuoteForm({ ...quoteForm, clientCompany: e.target.value })} placeholder="e.g. OK Contractors Ltd" className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Client Email / Phone</label>
                  <input value={quoteForm.clientEmail} onChange={(e) => setQuoteForm({ ...quoteForm, clientEmail: e.target.value })} placeholder="client@company.com" className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Valid Until</label>
                  <input type="date" value={quoteForm.validUntil} onChange={(e) => setQuoteForm({ ...quoteForm, validUntil: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div className="col-span-2">
                  <label className="font-medium text-slate-600 block mb-1">Client Address</label>
                  <input value={quoteForm.clientAddress} onChange={(e) => setQuoteForm({ ...quoteForm, clientAddress: e.target.value })} placeholder="Street, City, State" className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
              </div>

              <div>
                <label className="text-xs font-medium text-slate-600 block mb-1">Proposal Scope of Work</label>
                <textarea rows={3} value={quoteForm.scopeSummary} onChange={(e) => setQuoteForm({ ...quoteForm, scopeSummary: e.target.value })} placeholder="Describe deliverables or click AI Draft Scope..." className="w-full border border-slate-300 rounded-lg px-3 py-2 text-xs" />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Line Items</span>
                  {tenantData.catalog.length > 0 && (
                    <select
                      onChange={(e) => {
                        const cat = tenantData.catalog.find((x) => x.id === e.target.value);
                        if (cat) {
                          setQuoteForm((p) => ({
                            ...p,
                            items: [...p.items, { id: `qi-${Date.now()}`, catalogId: cat.id, description: cat.name, qty: 1, rate: Number(cat.unitPrice) }],
                          }));
                        }
                        e.target.value = '';
                      }}
                      className="text-xs border border-slate-300 rounded px-2 py-1"
                    >
                      <option value="">+ Insert ERP Item</option>
                      {tenantData.catalog.map((c) => <option key={c.id} value={c.id}>{c.name} ({formatMoney(c.unitPrice, quoteForm.currency)})</option>)}
                    </select>
                  )}
                </div>

                {quoteForm.items.map((item, idx) => (
                  <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      placeholder="Deliverable description"
                      value={item.description}
                      onChange={(e) => {
                        const items = [...quoteForm.items];
                        items[idx].description = e.target.value;
                        setQuoteForm({ ...quoteForm, items });
                      }}
                      className="col-span-6 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min="1"
                      value={item.qty}
                      onChange={(e) => {
                        const items = [...quoteForm.items];
                        items[idx].qty = Number(e.target.value);
                        setQuoteForm({ ...quoteForm, items });
                      }}
                      className="col-span-2 border border-slate-300 rounded-lg px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      value={item.rate}
                      onChange={(e) => {
                        const items = [...quoteForm.items];
                        items[idx].rate = Number(e.target.value);
                        setQuoteForm({ ...quoteForm, items });
                      }}
                      className="col-span-3 border border-slate-300 rounded-lg px-2 py-1.5 text-xs"
                    />
                    <button
                      onClick={() => setQuoteForm({ ...quoteForm, items: quoteForm.items.filter((_, i) => i !== idx) })}
                      className="col-span-1 text-rose-500 hover:text-rose-700 flex justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => setQuoteForm({ ...quoteForm, items: [...quoteForm.items, { id: `qi-${Date.now()}`, catalogId: '', description: '', qty: 1, rate: 0 }] })}
                  className="text-xs text-indigo-600 font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Line Item
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs pt-2 border-t border-slate-100">
                <div>
                  <label className="text-slate-600 block mb-1">Currency</label>
                  <select value={quoteForm.currency} onChange={(e) => setQuoteForm({ ...quoteForm, currency: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5">
                    {Object.keys(CURRENCIES).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-slate-600 block mb-1">Discount</label>
                  <input type="number" value={quoteForm.discount} onChange={(e) => setQuoteForm({ ...quoteForm, discount: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1">VAT (%)</label>
                  <input type="number" step="0.1" value={quoteForm.vatRate} onChange={(e) => setQuoteForm({ ...quoteForm, vatRate: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button onClick={handleSaveQuote} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700">
                  Save Quote
                </button>
                <button onClick={() => window.print()} className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5" /> Print / PDF
                </button>
              </div>

              {tenantData.quotes.length > 0 && (
                <div className="pt-4 border-t border-slate-200 space-y-2">
                  <div className="text-xs font-bold text-slate-700">Saved Quotes (Click to Convert to Invoice)</div>
                  {tenantData.quotes.map((q) => (
                    <div key={q.id} className="flex items-center justify-between p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs">
                      <div>
                        <span className="font-bold">{q.quoteNumber}</span> • {q.clientCompany} ({formatMoney(q.totalAmount, q.currency)})
                      </div>
                      <button
                        onClick={() => handleConvertQuoteToInvoice(q)}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-semibold hover:bg-emerald-700 flex items-center gap-1"
                      >
                        Convert to Invoice <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div id="printable-document" className="bg-white p-8 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
              <DocumentWatermark />
              <div className="relative z-10">
                <div className="flex justify-between items-start border-b border-slate-200 pb-5">
                  <div>
                    {activeTenant.logoUrl && (
                      <img
                        src={activeTenant.logoUrl}
                        alt={activeTenant.legalName}
                        className="h-14 w-auto object-contain mb-2"
                      />
                    )}
                    <div className="text-lg font-black text-slate-900">{activeTenant.legalName}</div>
                    {activeTenant.rcNumber && <div className="text-xs text-slate-500">{activeTenant.rcNumber}</div>}
                    <div className="text-xs text-slate-500">{activeTenant.address}</div>
                    <div className="text-xs text-slate-500">{activeTenant.email}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-black text-indigo-600">QUOTATION</div>
                    <div className="text-xs font-semibold text-slate-700 mt-1">{quoteForm.quoteNumber}</div>
                    <div className="text-xs text-slate-500">Valid Until: {quoteForm.validUntil}</div>
                  </div>
                </div>

                <div className="mt-5 text-xs">
                  <div className="text-slate-400 uppercase font-semibold">Prepared For</div>
                  {quoteForm.clientName && <div className="font-bold text-slate-900 text-sm mt-0.5">{quoteForm.clientName}</div>}
                  <div className={`${quoteForm.clientName ? 'font-semibold text-slate-700' : 'font-bold text-slate-900 text-sm mt-0.5'}`}>
                    {quoteForm.clientCompany || (!quoteForm.clientName ? 'Client Name / Company' : '')}
                  </div>
                  {quoteForm.clientEmail && <div className="text-slate-600">{quoteForm.clientEmail}</div>}
                  {quoteForm.clientAddress && <div className="text-slate-600">{quoteForm.clientAddress}</div>}
                </div>

                {quoteForm.scopeSummary && (
                  <div className="mt-4 p-3 rounded-lg bg-slate-50/90 border border-slate-200 text-xs text-slate-700 whitespace-pre-line">
                    <div className="font-bold text-slate-900 mb-1">Scope of Work</div>
                    {quoteForm.scopeSummary}
                  </div>
                )}

                <table className="w-full text-left text-xs mt-5 border-collapse">
                  <thead>
                    <tr className="border-b-2 border-slate-900 text-slate-700">
                      <th className="py-2">Description</th>
                      <th className="py-2 text-right">Qty</th>
                      <th className="py-2 text-right">Rate</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {quoteForm.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5">{item.description || '—'}</td>
                        <td className="py-2.5 text-right">{item.qty}</td>
                        <td className="py-2.5 text-right">{formatMoney(item.rate, quoteForm.currency)}</td>
                        <td className="py-2.5 text-right font-semibold">{formatMoney(item.qty * item.rate, quoteForm.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-6 flex justify-end">
                  <div className="w-60 space-y-1.5 text-xs">
                    <div className="flex justify-between"><span>Subtotal:</span><span>{formatMoney(quoteTotals.subtotal, quoteForm.currency)}</span></div>
                    {Number(quoteForm.discount) > 0 && (
                      <div className="flex justify-between text-emerald-700"><span>Discount:</span><span>-{formatMoney(quoteForm.discount, quoteForm.currency)}</span></div>
                    )}
                    <div className="flex justify-between"><span>VAT ({quoteForm.vatRate}%):</span><span>{formatMoney(quoteTotals.vatAmount, quoteForm.currency)}</span></div>
                    <div className="flex justify-between font-black text-sm border-t border-slate-900 pt-1.5">
                      <span>Total Estimate:</span><span>{formatMoney(quoteTotals.total, quoteForm.currency)}</span>
                    </div>
                  </div>
                </div>

                {activeTenant.stampUrl && (
                  <div className="mt-8 flex justify-end">
                    <div className="text-center">
                      <img
                        src={activeTenant.stampUrl}
                        alt="Authorized Stamp"
                        className="h-20 w-auto object-contain mx-auto"
                      />
                      <div className="text-[11px] font-semibold text-slate-600 border-t border-slate-300 pt-1 mt-1">
                        Authorized Signatory • {activeTenant.legalName}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'invoices' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">Company Tax Invoice Generator</h2>
                {Number.isFinite(activeLimits.maxInvoices) && (
                  <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded">
                    {tenantData.invoices.length} / {activeLimits.maxInvoices} Invoices Used
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Invoice Number</label>
                  <input value={invForm.invoiceNumber} onChange={(e) => setInvForm({ ...invForm, invoiceNumber: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Select Client from CRM</label>
                  <select
                    value={invForm.clientId}
                    onChange={(e) => {
                      const c = tenantData.clients.find((x) => x.id === e.target.value);
                      if (c) setInvForm({ ...invForm, clientId: c.id, clientCompany: c.company, clientName: c.name, clientEmail: c.email, clientAddress: c.address });
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2"
                  >
                    <option value="">-- Select Saved Client --</option>
                    {tenantData.clients.map((c) => <option key={c.id} value={c.id}>{c.company} {c.name ? `(${c.name})` : ''}</option>)}
                  </select>
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Client Contact Name *</label>
                  <input value={invForm.clientName} onChange={(e) => setInvForm({ ...invForm, clientName: e.target.value })} placeholder="e.g. Mr. Wilson Okpubigho" className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Client Company Name</label>
                  <input value={invForm.clientCompany} onChange={(e) => setInvForm({ ...invForm, clientCompany: e.target.value })} placeholder="e.g. OK Contractors Ltd" className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Client Email / Phone</label>
                  <input value={invForm.clientEmail} onChange={(e) => setInvForm({ ...invForm, clientEmail: e.target.value })} placeholder="client@company.com" className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Due Date</label>
                  <input type="date" value={invForm.dueDate} onChange={(e) => setInvForm({ ...invForm, dueDate: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div className="col-span-2">
                  <label className="font-medium text-slate-600 block mb-1">Client Address</label>
                  <input value={invForm.clientAddress} onChange={(e) => setInvForm({ ...invForm, clientAddress: e.target.value })} placeholder="Street, City, State" className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Billed Items</span>
                  {tenantData.catalog.length > 0 && (
                    <select
                      onChange={(e) => {
                        const cat = tenantData.catalog.find((x) => x.id === e.target.value);
                        if (cat) {
                          setInvForm((p) => ({
                            ...p,
                            items: [...p.items, { id: `ii-${Date.now()}`, catalogId: cat.id, description: cat.name, qty: 1, rate: Number(cat.unitPrice) }],
                          }));
                        }
                        e.target.value = '';
                      }}
                      className="text-xs border border-slate-300 rounded px-2 py-1"
                    >
                      <option value="">+ Insert ERP Item</option>
                      {tenantData.catalog.map((c) => <option key={c.id} value={c.id}>{c.name} ({c.itemType === 'Product' ? `${c.stockQty} in stock` : 'Service'})</option>)}
                    </select>
                  )}
                </div>
                {invForm.items.map((item, idx) => (
                  <div key={item.id} className="grid grid-cols-12 gap-2 items-center">
                    <input
                      placeholder="Item or service"
                      value={item.description}
                      onChange={(e) => {
                        const items = [...invForm.items];
                        items[idx].description = e.target.value;
                        setInvForm({ ...invForm, items });
                      }}
                      className="col-span-6 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min="1"
                      value={item.qty}
                      onChange={(e) => {
                        const items = [...invForm.items];
                        items[idx].qty = Number(e.target.value);
                        setInvForm({ ...invForm, items });
                      }}
                      className="col-span-2 border border-slate-300 rounded-lg px-2 py-1.5 text-xs"
                    />
                    <input
                      type="number"
                      min="0"
                      value={item.rate}
                      onChange={(e) => {
                        const items = [...invForm.items];
                        items[idx].rate = Number(e.target.value);
                        setInvForm({ ...invForm, items });
                      }}
                      className="col-span-3 border border-slate-300 rounded-lg px-2 py-1.5 text-xs"
                    />
                    <button
                      onClick={() => setInvForm({ ...invForm, items: invForm.items.filter((_, i) => i !== idx) })}
                      className="col-span-1 text-rose-500 hover:text-rose-700 flex justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
                <button
                  onClick={() => setInvForm({ ...invForm, items: [...invForm.items, { id: `ii-${Date.now()}`, catalogId: '', description: '', qty: 1, rate: 0 }] })}
                  className="text-xs text-indigo-600 font-semibold flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Line Item
                </button>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="text-slate-600 block mb-1">Currency</label>
                  <select value={invForm.currency} onChange={(e) => setInvForm({ ...invForm, currency: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5">
                    {Object.keys(CURRENCIES).map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-slate-600 block mb-1">Discount</label>
                  <input type="number" value={invForm.discount} onChange={(e) => setInvForm({ ...invForm, discount: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
                </div>
                <div>
                  <label className="text-slate-600 block mb-1">VAT (%)</label>
                  <input type="number" step="0.1" value={invForm.vatRate} onChange={(e) => setInvForm({ ...invForm, vatRate: e.target.value })} className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5" />
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Payment Method / Gateway</label>
                    <select value={invForm.paymentGateway} onChange={(e) => setInvForm({ ...invForm, paymentGateway: e.target.value })} className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5">
                      <option value="Direct Bank Transfer">Direct Bank Transfer</option>
                      <option value="Paystack">Paystack</option>
                      <option value="Flutterwave">Flutterwave</option>
                    </select>
                  </div>
                  {invForm.paymentGateway !== 'Direct Bank Transfer' && (
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Checkout Payment URL</label>
                      <input value={invForm.paymentLink} onChange={(e) => setInvForm({ ...invForm, paymentLink: e.target.value })} placeholder="https://paystack.com/pay/..." className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5" />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-200">
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Corporate Bank Name</label>
                    <input
                      value={invForm.bankName}
                      onChange={(e) => setInvForm({ ...invForm, bankName: e.target.value })}
                      placeholder="e.g. Zenith / GTBank"
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Account Name</label>
                    <input
                      value={invForm.accountName}
                      onChange={(e) => setInvForm({ ...invForm, accountName: e.target.value })}
                      placeholder="Company Account Name"
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-700 block mb-1">Account Number</label>
                    <input
                      value={invForm.accountNumber}
                      onChange={(e) => setInvForm({ ...invForm, accountNumber: e.target.value })}
                      placeholder="10-digit NUBAN"
                      className="w-full bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button onClick={handleSaveInvoice} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700">
                  Issue & Save Invoice
                </button>
                <button onClick={() => window.print()} className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5" /> Print / Export PDF
                </button>
              </div>
            </div>

            <div id="printable-document" className="bg-white p-8 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
              <DocumentWatermark />
              <div className="relative z-10">
                <div className="flex justify-between items-start border-b border-slate-200 pb-5">
                  <div>
                    {activeTenant.logoUrl && (
                      <img
                        src={activeTenant.logoUrl}
                        alt={activeTenant.legalName}
                        className="h-14 w-auto object-contain mb-2"
                      />
                    )}
                    <div className="text-lg font-black text-slate-900">{activeTenant.legalName}</div>
                    {activeTenant.rcNumber && <div className="text-xs text-slate-500">{activeTenant.rcNumber} {activeTenant.tin ? `• TIN: ${activeTenant.tin}` : ''}</div>}
                    <div className="text-xs text-slate-500">{activeTenant.address}</div>
                    <div className="text-xs text-slate-500">{activeTenant.email}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-black text-slate-900">INVOICE</div>
                    <div className="text-xs font-semibold text-indigo-600 mt-1">{invForm.invoiceNumber}</div>
                    <div className="text-xs text-slate-500">Issued: {invForm.issueDate}</div>
                    <div className="text-xs text-slate-500">Due: {invForm.dueDate}</div>
                  </div>
                </div>

                <div className="mt-5 text-xs">
                  <div className="text-slate-400 uppercase font-semibold">Bill To</div>
                  {invForm.clientName && <div className="font-bold text-slate-900 text-sm mt-0.5">{invForm.clientName}</div>}
                  <div className={`${invForm.clientName ? 'font-semibold text-slate-700' : 'font-bold text-slate-900 text-sm mt-0.5'}`}>
                    {invForm.clientCompany || (!invForm.clientName ? 'Client Name / Company' : '')}
                  </div>
                  {invForm.clientEmail && <div className="text-slate-600">{invForm.clientEmail}</div>}
                  {invForm.clientAddress && <div className="text-slate-600">{invForm.clientAddress}</div>}
                </div>

                <table className="w-full text-left text-xs mt-6 border-collapse">
                  <thead>
                    <tr className="border-b-2 border-slate-900 text-slate-700">
                      <th className="py-2">Description</th>
                      <th className="py-2 text-right">Qty</th>
                      <th className="py-2 text-right">Rate</th>
                      <th className="py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {invForm.items.map((item) => (
                      <tr key={item.id}>
                        <td className="py-2.5">{item.description || '—'}</td>
                        <td className="py-2.5 text-right">{item.qty}</td>
                        <td className="py-2.5 text-right">{formatMoney(item.rate, invForm.currency)}</td>
                        <td className="py-2.5 text-right font-semibold">{formatMoney(item.qty * item.rate, invForm.currency)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>

                <div className="mt-6 flex justify-between items-start gap-6">
                  <div className="text-xs text-slate-600 space-y-2 max-w-xs">
                    {(invForm.bankName || invForm.accountNumber) && (
                      <div className="p-3 rounded-lg bg-slate-50/90 border border-slate-200">
                        <div className="font-bold text-slate-900 mb-1">Corporate Bank Account Details</div>
                        {invForm.bankName && <div><span className="text-slate-500">Bank:</span> <span className="font-semibold">{invForm.bankName}</span></div>}
                        {invForm.accountName && <div><span className="text-slate-500">Account Name:</span> <span className="font-semibold">{invForm.accountName}</span></div>}
                        {invForm.accountNumber && <div><span className="text-slate-500">Account No:</span> <span className="font-bold text-slate-900">{invForm.accountNumber}</span></div>}
                      </div>
                    )}
                    {invForm.paymentLink && invForm.paymentGateway !== 'Direct Bank Transfer' && (
                      <div className="text-indigo-600 font-medium break-all">
                        Pay Online ({invForm.paymentGateway}): {invForm.paymentLink}
                      </div>
                    )}
                  </div>

                  <div className="w-60 space-y-1.5 text-xs">
                    <div className="flex justify-between"><span>Subtotal:</span><span>{formatMoney(invTotals.subtotal, invForm.currency)}</span></div>
                    {Number(invForm.discount) > 0 && (
                      <div className="flex justify-between text-emerald-700"><span>Discount:</span><span>-{formatMoney(invForm.discount, invForm.currency)}</span></div>
                    )}
                    <div className="flex justify-between"><span>VAT ({invForm.vatRate}%):</span><span>{formatMoney(invTotals.vatAmount, invForm.currency)}</span></div>
                    <div className="flex justify-between font-black text-sm border-t border-slate-900 pt-1.5">
                      <span>Total Due:</span><span>{formatMoney(invTotals.total, invForm.currency)}</span>
                    </div>
                  </div>
                </div>

                {activeTenant.stampUrl && (
                  <div className="mt-8 flex justify-end">
                    <div className="text-center">
                      <img
                        src={activeTenant.stampUrl}
                        alt="Authorized Stamp"
                        className="h-20 w-auto object-contain mx-auto"
                      />
                      <div className="text-[11px] font-semibold text-slate-600 border-t border-slate-300 pt-1 mt-1">
                        Authorized Signatory • {activeTenant.legalName}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'plans' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <div className="xl:col-span-4 bg-white p-6 rounded-xl border border-slate-200 space-y-3 h-fit">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" /> AI Business Plan Intake
                </h2>
                {Number.isFinite(activeLimits.maxPlans) && (
                  <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                    {tenantData.plans.length} / {activeLimits.maxPlans}
                  </span>
                )}
              </div>
              <div className="text-xs space-y-3">
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Client Business Name *</label>
                  <input value={planIntake.businessName} onChange={(e) => setPlanIntake({ ...planIntake, businessName: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Industry / Sector *</label>
                  <input value={planIntake.industry} onChange={(e) => setPlanIntake({ ...planIntake, industry: e.target.value })} placeholder="e.g. Quick-Commerce Logistics" className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-medium text-slate-600 block mb-1">Location</label>
                    <input value={planIntake.location} onChange={(e) => setPlanIntake({ ...planIntake, location: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                  </div>
                  <div>
                    <label className="font-medium text-slate-600 block mb-1">Capital / Target</label>
                    <input type="number" value={planIntake.fundingGoal} onChange={(e) => setPlanIntake({ ...planIntake, fundingGoal: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                  </div>
                </div>
                <div>
                  <label className="font-medium text-slate-600 block mb-1">Core Value Proposition</label>
                  <textarea rows={3} value={planIntake.summary} onChange={(e) => setPlanIntake({ ...planIntake, summary: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
                </div>
                <button
                  onClick={handleGenerateBusinessPlan}
                  disabled={isGeneratingPlan}
                  className="w-full py-2.5 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 flex items-center justify-center gap-2"
                >
                  <Sparkles className="w-4 h-4" /> {isGeneratingPlan ? 'Generating Plan...' : 'Generate Full Business Plan'}
                </button>
              </div>
            </div>

            <div className="xl:col-span-8">
              {!activePlan ? (
                <div className="bg-white p-12 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                  Enter client business details on the left to generate a 6-section strategic business plan with a 3-Year P&L projection table.
                </div>
              ) : (
                <div id="printable-document" className="bg-white p-8 rounded-xl border border-slate-200 space-y-6 relative overflow-hidden">
                  <DocumentWatermark />
                  <div className="relative z-10 space-y-6">
                    <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                      <div>
                        {activeTenant.logoUrl && (
                          <img
                            src={activeTenant.logoUrl}
                            alt={activeTenant.legalName}
                            className="h-12 w-auto object-contain mb-2"
                          />
                        )}
                        <div className="text-[11px] font-bold uppercase text-indigo-600">Prepared by {activeTenant.legalName}</div>
                        <h2 className="text-2xl font-black text-slate-900 mt-0.5">{activePlan.businessName}</h2>
                        <div className="text-xs text-slate-500">{activePlan.industry} • {activePlan.location}</div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => setPlanViewMode(planViewMode === 'edit' ? 'preview' : 'edit')} className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold">
                          {planViewMode === 'edit' ? 'Document View' : 'Edit Sections'}
                        </button>
                        <button onClick={() => window.print()} className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1">
                          <Printer className="w-3.5 h-3.5" /> PDF
                        </button>
                      </div>
                    </div>

                    {[
                      ['executiveSummary', '1. Executive Summary'],
                      ['marketAnalysis', '2. Market & Industry Analysis'],
                      ['productsServices', '3. Products & Service Architecture'],
                      ['marketingStrategy', '4. Go-To-Market & Growth Strategy'],
                      ['operationsPlan', '5. Operations & Governance Plan'],
                      ['financialNarrative', '6. Financial Assumptions'],
                    ].map(([key, title]) => (
                      <div key={key} className="space-y-1.5">
                        <h3 className="font-bold text-sm text-slate-900">{title}</h3>
                        {planViewMode === 'edit' ? (
                          <textarea
                            rows={3}
                            value={activePlan.sections[key]}
                            onChange={(e) => setActivePlan({ ...activePlan, sections: { ...activePlan.sections, [key]: e.target.value } })}
                            className="w-full border border-slate-200 rounded-lg p-2.5 text-xs text-slate-700"
                          />
                        ) : (
                          <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">{activePlan.sections[key]}</p>
                        )}
                      </div>
                    ))}

                    <div>
                      <h3 className="font-bold text-sm text-slate-900 mb-2">7. 3-Year Profit & Loss Projection ({activePlan.currency})</h3>
                      <table className="w-full text-left text-xs border border-slate-200">
                        <thead className="bg-slate-100">
                          <tr>
                            <th className="p-2.5 border-b">Period</th>
                            <th className="p-2.5 border-b text-right">Revenue</th>
                            <th className="p-2.5 border-b text-right">Direct Costs</th>
                            <th className="p-2.5 border-b text-right">Operating Exp</th>
                            <th className="p-2.5 border-b text-right">Net Profit</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {activePlan.financials.map((row, idx) => {
                            const net = Number(row.revenue) - Number(row.cogs) - Number(row.opex);
                            return (
                              <tr key={idx}>
                                <td className="p-2.5 font-semibold">{row.year}</td>
                                <td className="p-2.5 text-right">{formatMoney(row.revenue, activePlan.currency)}</td>
                                <td className="p-2.5 text-right">{formatMoney(row.cogs, activePlan.currency)}</td>
                                <td className="p-2.5 text-right">{formatMoney(row.opex, activePlan.currency)}</td>
                                <td className="p-2.5 text-right font-bold text-emerald-700">{formatMoney(net, activePlan.currency)}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'erp' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <h2 className="font-bold text-base">ERP Service & Inventory Catalog</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!catalogForm.name || !catalogForm.unitPrice) return;
                  const item = {
                    id: `cat-${Date.now()}`,
                    sku: catalogForm.sku || `SKU-${tenantData.catalog.length + 1}`,
                    name: catalogForm.name,
                    itemType: catalogForm.itemType,
                    category: catalogForm.category || 'General',
                    unitCost: Number(catalogForm.unitCost) || 0,
                    unitPrice: Number(catalogForm.unitPrice) || 0,
                    stockQty: Number(catalogForm.stockQty) || 0,
                    reorderLevel: Number(catalogForm.reorderLevel) || 5,
                  };
                  updateTenantData((c) => ({ ...c, catalog: [item, ...c.catalog] }));
                  setCatalogForm({ sku: '', name: '', itemType: 'Service', category: '', unitCost: '', unitPrice: '', stockQty: '0', reorderLevel: '5' });
                  showToast('Catalog item added to ERP');
                }}
                className="grid grid-cols-2 gap-2.5 text-xs"
              >
                <input placeholder="SKU (e.g. SKU-001)" value={catalogForm.sku} onChange={(e) => setCatalogForm({ ...catalogForm, sku: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <select value={catalogForm.itemType} onChange={(e) => setCatalogForm({ ...catalogForm, itemType: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                  <option value="Service">Service Package</option>
                  <option value="Product">Physical Inventory Product</option>
                </select>
                <input required placeholder="Item / Service Name *" value={catalogForm.name} onChange={(e) => setCatalogForm({ ...catalogForm, name: e.target.value })} className="col-span-2 border border-slate-300 rounded-lg px-3 py-2" />
                <input type="number" placeholder="Unit Cost" value={catalogForm.unitCost} onChange={(e) => setCatalogForm({ ...catalogForm, unitCost: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <input required type="number" placeholder="Selling Price *" value={catalogForm.unitPrice} onChange={(e) => setCatalogForm({ ...catalogForm, unitPrice: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                {catalogForm.itemType === 'Product' && (
                  <>
                    <input type="number" placeholder="Opening Stock Qty" value={catalogForm.stockQty} onChange={(e) => setCatalogForm({ ...catalogForm, stockQty: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                    <input type="number" placeholder="Reorder Alert Level" value={catalogForm.reorderLevel} onChange={(e) => setCatalogForm({ ...catalogForm, reorderLevel: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                  </>
                )}
                <button type="submit" className="col-span-2 py-2 bg-indigo-600 text-white rounded-lg font-semibold">Add to ERP Catalog</button>
              </form>

              <div className="divide-y divide-slate-100 text-xs">
                {tenantData.catalog.map((c) => (
                  <div key={c.id} className="py-2.5 flex justify-between items-center">
                    <div>
                      <div className="font-bold">{c.name} <span className="text-slate-400 font-normal">({c.sku})</span></div>
                      <div className="text-slate-500">
                        Price: {formatMoney(c.unitPrice, activeTenant.defaultCurrency)}
                        {c.itemType === 'Product' && ` • Remaining Stock: ${c.stockQty}`}
                      </div>
                    </div>
                    {c.itemType === 'Product' && Number(c.stockQty) <= Number(c.reorderLevel) && (
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-700 font-semibold">
                        {Number(c.stockQty) === 0 ? 'Out of Stock' : 'Low Stock'}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <h2 className="font-bold text-base">ERP Operating Expense Ledger</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!expenseForm.vendor || !expenseForm.amount) return;
                  const exp = { id: `exp-${Date.now()}`, ...expenseForm, amount: Number(expenseForm.amount) };
                  updateTenantData((c) => ({ ...c, expenses: [exp, ...c.expenses] }));
                  setExpenseForm({ expenseDate: new Date().toISOString().split('T')[0], category: 'Operations', vendor: '', description: '', amount: '' });
                  showToast('Operating expense logged');
                }}
                className="grid grid-cols-2 gap-2.5 text-xs"
              >
                <input type="date" value={expenseForm.expenseDate} onChange={(e) => setExpenseForm({ ...expenseForm, expenseDate: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <select value={expenseForm.category} onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                  <option value="Operations">Operations</option>
                  <option value="Cloud & Software">Cloud & Software</option>
                  <option value="Marketing & Ads">Marketing & Ads</option>
                  <option value="Payroll & Contractors">Payroll & Contractors</option>
                  <option value="Statutory & Filings">Statutory & Filings</option>
                </select>
                <input required placeholder="Vendor / Payee *" value={expenseForm.vendor} onChange={(e) => setExpenseForm({ ...expenseForm, vendor: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <input required type="number" placeholder="Amount *" value={expenseForm.amount} onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <button type="submit" className="col-span-2 py-2 bg-slate-900 text-white rounded-lg font-semibold">Record Expense</button>
              </form>

              <div className="divide-y divide-slate-100 text-xs">
                {tenantData.expenses.map((ex) => (
                  <div key={ex.id} className="py-2.5 flex justify-between items-center">
                    <div>
                      <div className="font-bold">{ex.vendor} <span className="text-slate-400 font-normal">• {ex.category}</span></div>
                      <div className="text-slate-500">{ex.expenseDate}</div>
                    </div>
                    <div className="font-bold text-rose-600">-{formatMoney(ex.amount, activeTenant.defaultCurrency)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'erm' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <h2 className="font-bold text-base">Enterprise Risk Register (ERM Matrix)</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!riskForm.title) return;
                  const risk = { id: `rsk-${Date.now()}`, ...riskForm, status: 'Open' };
                  updateTenantData((c) => ({ ...c, risks: [risk, ...c.risks] }));
                  setRiskForm({ title: '', category: 'Operational', likelihood: 3, impact: 3, mitigationPlan: '', owner: '' });
                  showToast('Risk logged to ERM Register');
                }}
                className="grid grid-cols-2 gap-2.5 text-xs"
              >
                <input required placeholder="Risk Title *" value={riskForm.title} onChange={(e) => setRiskForm({ ...riskForm, title: e.target.value })} className="col-span-2 border border-slate-300 rounded-lg px-3 py-2" />
                <select value={riskForm.category} onChange={(e) => setRiskForm({ ...riskForm, category: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                  <option value="Financial">Financial</option>
                  <option value="Operational">Operational</option>
                  <option value="Regulatory">Regulatory</option>
                  <option value="Cybersecurity">Cybersecurity</option>
                </select>
                <input placeholder="Risk Owner" value={riskForm.owner} onChange={(e) => setRiskForm({ ...riskForm, owner: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <div>
                  <label className="text-[11px] text-slate-500">Likelihood (1-5)</label>
                  <input type="number" min="1" max="5" value={riskForm.likelihood} onChange={(e) => setRiskForm({ ...riskForm, likelihood: Number(e.target.value) })} className="w-full border border-slate-300 rounded-lg px-3 py-1.5" />
                </div>
                <div>
                  <label className="text-[11px] text-slate-500">Impact (1-5)</label>
                  <input type="number" min="1" max="5" value={riskForm.impact} onChange={(e) => setRiskForm({ ...riskForm, impact: Number(e.target.value) })} className="w-full border border-slate-300 rounded-lg px-3 py-1.5" />
                </div>
                <input placeholder="Mitigation Control Plan" value={riskForm.mitigationPlan} onChange={(e) => setRiskForm({ ...riskForm, mitigationPlan: e.target.value })} className="col-span-2 border border-slate-300 rounded-lg px-3 py-2" />
                <button type="submit" className="col-span-2 py-2 bg-indigo-600 text-white rounded-lg font-semibold">Add Risk Entry</button>
              </form>

              <div className="space-y-2 text-xs">
                {tenantData.risks.map((r) => {
                  const score = Number(r.likelihood) * Number(r.impact);
                  return (
                    <div key={r.id} className="p-3 rounded-lg border border-slate-200 flex justify-between items-start">
                      <div>
                        <div className="font-bold">{r.title} <span className="text-slate-400 font-normal">({r.category})</span></div>
                        <div className="text-slate-500 mt-0.5">{r.mitigationPlan}</div>
                      </div>
                      <span className={`px-2 py-0.5 rounded font-bold ${score >= 15 ? 'bg-rose-100 text-rose-700' : score >= 8 ? 'bg-amber-100 text-amber-700' : 'bg-emerald-100 text-emerald-700'}`}>
                        Score: {score}/25
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <h2 className="font-bold text-base">Statutory & Regulatory Compliance</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!complianceForm.obligation || !complianceForm.dueDate) return;
                  updateTenantData((c) => ({ ...c, compliance: [{ id: `cmp-${Date.now()}`, ...complianceForm }, ...c.compliance] }));
                  setComplianceForm({ authority: 'CAC', obligation: '', dueDate: '', status: 'Pending' });
                  showToast('Compliance obligation tracked');
                }}
                className="grid grid-cols-2 gap-2.5 text-xs"
              >
                <select value={complianceForm.authority} onChange={(e) => setComplianceForm({ ...complianceForm, authority: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2">
                  <option value="CAC">CAC (Annual Returns)</option>
                  <option value="FIRS">FIRS (VAT / CIT)</option>
                  <option value="SCUML">SCUML / EFCC</option>
                  <option value="NDPR">NDPC / Data Privacy</option>
                </select>
                <input required type="date" value={complianceForm.dueDate} onChange={(e) => setComplianceForm({ ...complianceForm, dueDate: e.target.value })} className="border border-slate-300 rounded-lg px-3 py-2" />
                <input required placeholder="Filing / Compliance Obligation *" value={complianceForm.obligation} onChange={(e) => setComplianceForm({ ...complianceForm, obligation: e.target.value })} className="col-span-2 border border-slate-300 rounded-lg px-3 py-2" />
                <button type="submit" className="col-span-2 py-2 bg-slate-900 text-white rounded-lg font-semibold">Track Obligation</button>
              </form>

              <div className="divide-y divide-slate-100 text-xs">
                {tenantData.compliance.map((c) => (
                  <div key={c.id} className="py-2.5 flex justify-between items-center">
                    <div>
                      <div className="font-bold">{c.authority}: {c.obligation}</div>
                      <div className="text-slate-500">Due: {c.dueDate}</div>
                    </div>
                    <button
                      onClick={() =>
                        updateTenantData((curr) => ({
                          ...curr,
                          compliance: curr.compliance.map((x) =>
                            x.id === c.id ? { ...x, status: x.status === 'Compliant' ? 'Pending' : 'Compliant' } : x
                          ),
                        }))
                      }
                      className={`px-2.5 py-1 rounded font-semibold ${c.status === 'Compliant' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}
                    >
                      {c.status}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'clients' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newClient.company && !newClient.name) return;
                updateTenantData((c) => ({ ...c, clients: [{ id: `cli-${Date.now()}`, ...newClient }, ...c.clients] }));
                setNewClient({ name: '', company: '', rcOrTin: '', email: '', phone: '', address: '' });
                showToast('Client saved to CRM');
              }}
              className="bg-white p-6 rounded-xl border border-slate-200 space-y-3 text-xs h-fit"
            >
              <h2 className="font-bold text-base">Add Client to CRM</h2>
              <input placeholder="Client Contact Name *" value={newClient.name} onChange={(e) => setNewClient({ ...newClient, name: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Client Company Name" value={newClient.company} onChange={(e) => setNewClient({ ...newClient, company: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="RC Number / TIN" value={newClient.rcOrTin} onChange={(e) => setNewClient({ ...newClient, rcOrTin: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              <input type="email" placeholder="Email" value={newClient.email} onChange={(e) => setNewClient({ ...newClient, email: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Phone" value={newClient.phone} onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              <input placeholder="Address" value={newClient.address} onChange={(e) => setNewClient({ ...newClient, address: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
              <button type="submit" className="w-full py-2 bg-indigo-600 text-white rounded-lg font-semibold">Save Client</button>
            </form>

            <div className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200">
              <h2 className="font-bold text-base mb-4">Client Directory ({tenantData.clients.length})</h2>
              {tenantData.clients.length === 0 ? (
                <p className="text-xs text-slate-500">No clients saved yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 text-xs">
                  {tenantData.clients.map((c) => (
                    <div key={c.id} className="py-3 flex justify-between items-center">
                      <div>
                        <div className="font-bold text-slate-900">{c.name || c.company}</div>
                        <div className="text-slate-500">{c.company} {c.email ? `• ${c.email}` : ''} {c.rcOrTin ? `• ${c.rcOrTin}` : ''}</div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setQuoteForm((p) => ({ ...p, clientId: c.id, clientCompany: c.company, clientName: c.name, clientEmail: c.email, clientAddress: c.address }));
                            setActiveTab('quotes');
                          }}
                          className="px-2.5 py-1 bg-slate-100 rounded font-medium hover:bg-slate-200"
                        >
                          Quote
                        </button>
                        <button
                          onClick={() => {
                            setInvForm((p) => ({ ...p, clientId: c.id, clientCompany: c.company, clientName: c.name, clientEmail: c.email, clientAddress: c.address }));
                            setActiveTab('invoices');
                          }}
                          className="px-2.5 py-1 bg-indigo-50 text-indigo-700 rounded font-medium hover:bg-indigo-100"
                        >
                          Invoice
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'developers' && (
          <div className="max-w-3xl bg-white p-6 rounded-xl border border-slate-200 space-y-5 text-xs">
            <div>
              <h2 className="font-bold text-base flex items-center gap-2">
                <Key className="w-4 h-4 text-indigo-600" /> Developer REST API Keys & Endpoints
              </h2>
              <p className="text-slate-500 mt-1">
                Generate scoped API credentials so external apps, POS systems, or client developers can push/pull invoices and clients for <span className="font-semibold text-slate-700">{activeTenant.legalName}</span>.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-900 text-slate-200 space-y-2 font-mono text-[11px]">
              <div className="text-indigo-400 font-semibold">Supabase REST Base Endpoint:</div>
              <div>{sbConfig.url ? `${sbConfig.url}/rest/v1/invoices` : 'https://<your-project>.supabase.co/rest/v1/invoices'}</div>
              <div className="text-slate-400 pt-1">Headers: apikey: &lt;PUBLISHABLE_KEY&gt; | Authorization: Bearer &lt;SESSION_TOKEN&gt;</div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newApiKeyLabel.trim()) return;
                const randomToken = `zbs_live_${Math.random().toString(36).substring(2, 14)}${Math.random().toString(36).substring(2, 14)}`;
                const keyObj = {
                  id: `key-${Date.now()}`,
                  label: newApiKeyLabel.trim(),
                  token: randomToken,
                  tenantId: activeTenant.id,
                  createdAt: new Date().toISOString().split('T')[0],
                };
                updateTenantData((c) => ({ ...c, apiKeys: [keyObj, ...(c.apiKeys || [])] }));
                setNewApiKeyLabel('');
                showToast('Developer API Key generated');
              }}
              className="flex gap-2"
            >
              <input
                required
                placeholder="Key label (e.g. POS Integration, Website Checkout)"
                value={newApiKeyLabel}
                onChange={(e) => setNewApiKeyLabel(e.target.value)}
                className="flex-1 border border-slate-300 rounded-lg px-3 py-2"
              />
              <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold">
                Generate API Key
              </button>
            </form>

            <div className="divide-y divide-slate-100">
              {(tenantData.apiKeys || []).length === 0 ? (
                <div className="py-6 text-center text-slate-500">No developer API keys created yet for this workspace.</div>
              ) : (
                tenantData.apiKeys.map((k) => (
                  <div key={k.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-bold text-slate-900">{k.label}</div>
                      <div className="font-mono text-[11px] text-slate-600 mt-0.5">{k.token}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(k.token);
                          showToast('API key copied to clipboard');
                        }}
                        className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 rounded font-semibold flex items-center gap-1"
                      >
                        <Copy className="w-3 h-3" /> Copy
                      </button>
                      <button
                        type="button"
                        onClick={() => updateTenantData((c) => ({ ...c, apiKeys: c.apiKeys.filter((x) => x.id !== k.id) }))}
                        className="px-2.5 py-1 bg-rose-50 text-rose-600 hover:bg-rose-100 rounded font-semibold"
                      >
                        Revoke
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {activeTab === 'tenants' && isSuperAdmin && (
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-base">White-Label SaaS Client Workspaces & Subscription Plans</h2>
                <p className="text-xs text-slate-500">Manage client subscription tiers (Free Trial, Starter ₦5k, Growth ₦12.5k, Enterprise ₦25k).</p>
              </div>
              <button onClick={() => setShowNewTenantModal(true)} className="px-3.5 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" /> Provision Client Workspace
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {tenants.map((t) => (
                <div key={t.id} className={`p-4 rounded-xl border ${t.id === activeTenant.id ? 'border-indigo-500 bg-indigo-50/30' : 'border-slate-200'}`}>
                  <div className="flex justify-between items-start gap-2">
                    <div>
                      <div className="font-bold text-sm text-slate-900">{t.legalName}</div>
                      <div className="text-xs text-slate-500">Login Email: {t.ownerEmail || t.email} • {t.rcNumber || 'No RC'}</div>
                    </div>
                    <select
                      value={t.planTier}
                      onChange={async (e) => {
                        const updated = { ...t, planTier: e.target.value };
                        await persistTenantProfile(updated);
                      }}
                      className="text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded px-2 py-1"
                    >
                      {Object.keys(PLAN_LIMITS).map((tier) => (
                        <option key={tier} value={tier}>{tier}</option>
                      ))}
                    </select>
                  </div>
                  <div className="mt-3 flex justify-end">
                    <button
                      onClick={() => setActiveTenantId(t.id)}
                      className="text-xs font-semibold text-indigo-600 hover:underline"
                    >
                      {t.id === activeTenant.id ? 'Currently Active Workspace' : 'Inspect Workspace →'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'settings' && (
          <div className="max-w-2xl bg-white p-6 rounded-xl border border-slate-200 space-y-4 text-xs">
            <h2 className="font-bold text-base">Company Identity, Corporate Bank Account, Logo & Stamp</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="font-medium text-slate-600 block mb-1">Official Legal Name</label>
                <input
                  value={activeTenant.legalName}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, legalName: e.target.value } : t)))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 block mb-1">Trading / Brand Name</label>
                <input
                  value={activeTenant.tradingName}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, tradingName: e.target.value } : t)))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 block mb-1">RC Number</label>
                <input
                  value={activeTenant.rcNumber}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, rcNumber: e.target.value } : t)))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 block mb-1">Tax ID (TIN)</label>
                <input
                  value={activeTenant.tin}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, tin: e.target.value } : t)))}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div className="col-span-2">
                <label className="font-medium text-slate-600 block mb-1">Business Address</label>
                <input
                  value={activeTenant.address}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, address: e.target.value } : t)))}
                  placeholder="Office / Shop Address"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 block mb-1">Corporate Bank Name</label>
                <input
                  value={activeTenant.bankName}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, bankName: e.target.value } : t)))}
                  placeholder="e.g. Zenith Bank / GTBank"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="font-medium text-slate-600 block mb-1">Corporate Account Number</label>
                <input
                  value={activeTenant.accountNumber}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, accountNumber: e.target.value } : t)))}
                  placeholder="10-digit NUBAN"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div className="col-span-2">
                <label className="font-medium text-slate-600 block mb-1">Corporate Account Name</label>
                <input
                  value={activeTenant.accountName}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, accountName: e.target.value } : t)))}
                  placeholder="Official Company Account Name"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <div className="col-span-2 flex items-center gap-2 pt-1">
                <input
                  id="wm-toggle"
                  type="checkbox"
                  checked={activeTenant.watermarkEnabled}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, watermarkEnabled: e.target.checked } : t)))}
                />
                <label htmlFor="wm-toggle" className="font-medium text-slate-700">
                  Show Logo Watermark in Background of Invoices, Quotes & Business Plans
                </label>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
              <div className="p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 space-y-2">
                <label className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-indigo-600" /> Company Logo & Watermark
                </label>
                {activeTenant.logoUrl && (
                  <div className="flex items-center justify-between bg-white p-2 rounded border border-slate-200">
                    <img src={activeTenant.logoUrl} alt="Company Logo" className="h-12 w-auto object-contain" />
                    <button
                      type="button"
                      onClick={async () => {
                        await persistTenantProfile({ ...activeTenant, logoUrl: '' });
                      }}
                      className="text-rose-600 text-[11px] font-semibold"
                    >
                      Remove
                    </button>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleBrandImageUpload('logoUrl', e.target.files?.[0])}
                  className="w-full text-[11px] text-slate-600"
                />
              </div>

              <div className="p-3.5 rounded-xl border border-dashed border-slate-300 bg-slate-50 space-y-2">
                <label className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-indigo-600" /> Official Company Stamp
                </label>
                {activeTenant.stampUrl && (
                  <div className="flex items-center justify-between bg-white p-2 rounded border border-slate-200">
                    <img src={activeTenant.stampUrl} alt="Company Stamp" className="h-14 w-auto object-contain" />
                    <button
                      type="button"
                      onClick={async () => {
                        await persistTenantProfile({ ...activeTenant, stampUrl: '' });
                      }}
                      className="text-rose-600 text-[11px] font-semibold"
                    >
                      Remove
                    </button>
                  </div>
                )}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => handleBrandImageUpload('stampUrl', e.target.files?.[0])}
                  className="w-full text-[11px] text-slate-600"
                />
              </div>
            </div>

            <button
              onClick={async () => {
                await persistTenantProfile(activeTenant);
                showToast('Company profile, bank details, logo & stamp saved to your private workspace');
              }}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold"
            >
              Save Company Settings
            </button>
          </div>
        )}
      </main>

      {showCloudModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl max-w-md w-full p-6 space-y-4 text-xs">
            <h3 className="font-bold text-base">Connect Live Supabase Backend</h3>
            <div>
              <label className="font-medium text-slate-600 block mb-1">Supabase Project URL</label>
              <input value={sbConfig.url} onChange={(e) => setSbConfig({ ...sbConfig, url: e.target.value })} placeholder="https://xxxx.supabase.co" className="w-full border border-slate-300 rounded-lg px-3 py-2" />
            </div>
            <div>
              <label className="font-medium text-slate-600 block mb-1">Supabase Publishable Key</label>
              <input value={sbConfig.anonKey} onChange={(e) => setSbConfig({ ...sbConfig, anonKey: e.target.value })} placeholder="sb_publishable_..." className="w-full border border-slate-300 rounded-lg px-3 py-2" />
            </div>
            <div className="flex justify-end gap-2">
              <button onClick={() => setShowCloudModal(false)} className="px-3 py-2 border border-slate-300 rounded-lg">Cancel</button>
              <button
                onClick={() => {
                  const next = { ...sbConfig, connected: Boolean(sbConfig.url && sbConfig.anonKey) };
                  setSbConfig(next);
                  localStorage.setItem('zbs_prod_sb_config', JSON.stringify(next));
                  setShowCloudModal(false);
                  showToast(next.connected ? 'Connected to Supabase PostgreSQL' : 'Switched to Local Storage');
                }}
                className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold"
              >
                Save & Connect
              </button>
            </div>
          </div>
        </div>
      )}

      {showNewTenantModal && (
        <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleCreateTenant} className="bg-white rounded-xl max-w-md w-full p-6 space-y-3 text-xs">
            <h3 className="font-bold text-base">Provision White-Label SaaS Client Workspace</h3>
            <input required placeholder="Client Company Legal Name *" value={newTenantForm.legalName} onChange={(e) => setNewTenantForm({ ...newTenantForm, legalName: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
            <input placeholder="Trading Name" value={newTenantForm.tradingName} onChange={(e) => setNewTenantForm({ ...newTenantForm, tradingName: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
            <input placeholder="RC / Registration Number" value={newTenantForm.rcNumber} onChange={(e) => setNewTenantForm({ ...newTenantForm, rcNumber: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
            <input required type="email" placeholder="Client Login Email *" value={newTenantForm.email} onChange={(e) => setNewTenantForm({ ...newTenantForm, email: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
            <select value={newTenantForm.planTier} onChange={(e) => setNewTenantForm({ ...newTenantForm, planTier: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2">
              <option value="Free Trial">Free Trial (5 Invoices, 1 AI Plan)</option>
              <option value="Starter">Starter Plan (₦5,000/mo)</option>
              <option value="Growth">Growth Plan (₦12,500/mo)</option>
              <option value="Enterprise">Enterprise Plan (₦25,000/mo)</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowNewTenantModal(false)} className="px-3 py-2 border border-slate-300 rounded-lg">Cancel</button>
              <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold">Create Tenant</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
