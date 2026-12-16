import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  LayoutDashboard, FileText, Users, Settings, Plus, Trash2,
  Printer, Sparkles, CheckCircle2, Cloud, HardDrive,
  Package, Layers, FileCheck2, ShieldAlert,
  ArrowRight, ChevronRight, Upload, Lock, LogOut, Building2, Key, Copy, MailCheck,
  FolderOpen, Share2, RotateCw, Stamp, Type, Download, ExternalLink,
  ScanLine, Truck, Sun, Moon, Palette, BellRing, FileSpreadsheet, Crown, CreditCard, QrCode
} from 'lucide-react';

const CURRENCIES = {
  NGN: { symbol: '₦', label: 'NGN (₦)' },
  USD: { symbol: '$', label: 'USD ($)' },
  GBP: { symbol: '£', label: 'GBP (£)' },
  EUR: { symbol: '€', label: 'EUR (€)' },
};

const FALLBACK_USD_TO_NGN = 1380; // Fallback only if offline; app fetches live rate daily

const DOC_THEMES = {
  classic: {
    id: 'classic',
    label: 'Classic Corporate',
    accentText: 'text-indigo-600',
    headerBg: 'bg-white',
    headerText: 'text-slate-900',
    borderAccent: 'border-slate-900',
  },
  teal: {
    id: 'teal',
    label: 'Modern Teal-Navy',
    accentText: 'text-teal-700',
    headerBg: 'bg-slate-900 text-white p-5 rounded-xl',
    headerText: 'text-white',
    borderAccent: 'border-teal-600',
  },
  gold: {
    id: 'gold',
    label: 'Executive Gold',
    accentText: 'text-amber-700',
    headerBg: 'bg-amber-50/70 p-5 rounded-xl border border-amber-200',
    headerText: 'text-slate-900',
    borderAccent: 'border-amber-600',
  },
  minimal: {
    id: 'minimal',
    label: 'Minimal Clean',
    accentText: 'text-slate-700',
    headerBg: 'bg-white',
    headerText: 'text-slate-900',
    borderAccent: 'border-slate-300',
  },
};

const ORDER_STAGES = ['Order Placed', 'Processing / Packed', 'Out for Delivery', 'Delivered'];

const PLAN_LIMITS = {
  'Free Trial': {
    monthlyUsd: 0,
    annualUsd: 0,
    maxInvoices: 5,
    maxBookkeepingScans: 5,
    maxOrders: 5,
    maxPlans: 1,
    erpEnabled: false,
    ermEnabled: false,
    apiEnabled: false,
    tagline: 'Try core tools before upgrading',
    features: ['Up to 5 Invoices & Quotes', '5 AI Receipt Bookkeeping Scans', '5 Live Tracked Orders', '1 AI Business Plan'],
  },
  Starter: {
    monthlyUsd: 20,
    annualUsd: 192, // $16/mo billed annually (20% discount)
    maxInvoices: 100,
    maxBookkeepingScans: 100,
    maxOrders: 100,
    maxPlans: 2,
    erpEnabled: true,
    ermEnabled: false,
    apiEnabled: false,
    tagline: 'For growing businesses & solo founders',
    features: ['100 Invoices & Quotes / mo', '100 AI Receipt Scans + CSV Export', '100 Real-Time Tracked Orders', '2 AI Business Plans + 2 Bank Accounts'],
  },
  Growth: {
    monthlyUsd: 45,
    annualUsd: 432, // $36/mo billed annually (20% discount)
    maxInvoices: Infinity,
    maxBookkeepingScans: Infinity,
    maxOrders: Infinity,
    maxPlans: 10,
    erpEnabled: true,
    ermEnabled: false,
    apiEnabled: false,
    tagline: 'Unlimited billing, bookkeeping & ERP inventory',
    features: ['Unlimited Invoices, Quotes & Orders', 'Unlimited AI Receipt Bookkeeping', '10 AI Business Plans / mo', 'Full ERP Inventory + 3 Payment Accounts & QR'],
  },
  Enterprise: {
    monthlyUsd: 85,
    annualUsd: 816, // $68/mo billed annually (20% discount)
    maxInvoices: Infinity,
    maxBookkeepingScans: Infinity,
    maxOrders: Infinity,
    maxPlans: Infinity,
    erpEnabled: true,
    ermEnabled: true,
    apiEnabled: true,
    tagline: 'Full corporate suite with ERM & API access',
    features: ['Unlimited Everything Across Modules', 'ERM Risk & Statutory Compliance Matrix', 'Developer REST API Keys & Webhooks', 'Priority Support & White-Label Brand Kit'],
  },
  'Enterprise (Parent)': {
    monthlyUsd: 0,
    annualUsd: 0,
    maxInvoices: Infinity,
    maxBookkeepingScans: Infinity,
    maxOrders: Infinity,
    maxPlans: Infinity,
    erpEnabled: true,
    ermEnabled: true,
    apiEnabled: true,
    tagline: 'Super Admin HQ Account',
    features: ['Full HQ Access'],
  },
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
  intlAccountLabel: 'International / Flutterwave / Paystack Account',
  intlBankOrProvider: '',
  intlAccountName: 'KRISHNYANSH ZENOVA PEAKS LTD',
  intlAccountNumberOrLink: '',
  extraAccountLabel: 'Additional Settlement Account',
  extraBankName: '',
  extraAccountName: '',
  extraAccountNumber: '',
  paymentQrUrl: '',
  defaultCurrency: 'NGN',
  vatRate: 7.5,
  watermarkText: 'KRISHNYANSH ZENOVA PEAKS LTD',
  watermarkEnabled: true,
  logoUrl: '/logo.png',
  stampUrl: '/stamp.png',
  planTier: 'Enterprise (Parent)',
  billingCycle: 'Annual',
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
    intlAccountLabel: 'International / Domiciliary / Payment Account',
    intlBankOrProvider: '',
    intlAccountName: legal,
    intlAccountNumberOrLink: '',
    extraAccountLabel: 'Additional Account',
    extraBankName: '',
    extraAccountName: '',
    extraAccountNumber: '',
    paymentQrUrl: '',
    defaultCurrency: 'NGN',
    vatRate: 7.5,
    watermarkText: legal,
    watermarkEnabled: true,
    logoUrl: '',
    stampUrl: '',
    planTier: 'Free Trial',
    billingCycle: 'Monthly',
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
  incomeEntries: [],
  orders: [],
  risks: [],
  compliance: [],
  apiKeys: [],
  documents: [],
});

export default function App() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('zbs_ui_dark') === 'true');
  useEffect(() => {
    localStorage.setItem('zbs_ui_dark', String(darkMode));
  }, [darkMode]);
const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  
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

  // HQ SaaS Subscription Payment Keys (Paystack & Flutterwave Public Keys + Permanent Payment Links)
  const [hqPaymentCfg, setHqPaymentCfg] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('zbs_hq_payment_cfg')) || {
        paystackPublicKey: import.meta.env?.VITE_PAYSTACK_PUBLIC_KEY || '',
        flutterwavePublicKey: import.meta.env?.VITE_FLUTTERWAVE_PUBLIC_KEY || '',
        paystackStarterLink: '',
        paystackGrowthLink: '',
        paystackEnterpriseLink: '',
        flutterwaveLink: '',
      };
    } catch {
      return {
        paystackPublicKey: '',
        flutterwavePublicKey: '',
        paystackStarterLink: '',
        paystackGrowthLink: '',
        paystackEnterpriseLink: '',
        flutterwaveLink: '',
      };
    }
  });

  // Live Daily USD -> NGN Exchange Rate Fetcher
  const [liveUsdToNgn, setLiveUsdToNgn] = useState(() => {
    const cached = Number(localStorage.getItem('zbs_live_usd_ngn'));
    return cached > 0 ? cached : FALLBACK_USD_TO_NGN;
  });
  const [fxUpdatedAt, setFxUpdatedAt] = useState(() => localStorage.getItem('zbs_live_usd_ngn_time') || 'Live');

  useEffect(() => {
    let active = true;
    const fetchTodayUsdNgn = async () => {
      try {
        const res = await fetch('https://open.er-api.com/v6/latest/USD');
        const data = await res.json();
        const rate = Number(data?.rates?.NGN);
        if (active && rate > 0) {
          const rounded = Math.round(rate * 100) / 100;
          setLiveUsdToNgn(rounded);
          const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setFxUpdatedAt(`Today ${stamp}`);
          localStorage.setItem('zbs_live_usd_ngn', String(rounded));
          localStorage.setItem('zbs_live_usd_ngn_time', `Today ${stamp}`);
        }
      } catch {
        // Keeps last cached live rate if offline
      }
    };
    fetchTodayUsdNgn();
    return () => { active = false; };
  }, []);

  const [aiVisionKey, setAiVisionKey] = useState(() => localStorage.getItem('zbs_gemini_api_key') || import.meta.env?.VITE_GEMINI_API_KEY || '');

  const [driveConfig, setDriveConfig] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('zbs_google_drive_cfg')) || {
        apiKey: import.meta.env?.VITE_GOOGLE_API_KEY || '',
        clientId: import.meta.env?.VITE_GOOGLE_CLIENT_ID || '',
      };
    } catch {
      return { apiKey: '', clientId: '' };
    }
  });

  const [showCloudModal, setShowCloudModal] = useState(false);
  const [upgradeModal, setUpgradeModal] = useState({
    open: false,
    reason: '',
    billingCycle: 'Annual',
    selectedTier: 'Starter',
    gateway: 'Paystack',
  });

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
  const [authMode, setAuthMode] = useState('login');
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
    legalName: '', tradingName: '', rcNumber: '', email: '', address: '', defaultCurrency: 'NGN', planTier: 'Starter',
  });

  const [store, setStore] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('zbs_prod_store')) || {};
    } catch {
      return {};
    }
  });

  const isSuperAdmin = authUser?.email?.toLowerCase() === SUPER_ADMIN_EMAIL.toLowerCase();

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
    () => PLAN_LIMITS[activeTenant.planTier] || PLAN_LIMITS['Free Trial'],
    [activeTenant.planTier]
  );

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
    try {
      const tid = activeTenant.id;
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
          incomeEntries: prev[tid]?.incomeEntries || [],
          orders: prev[tid]?.orders || [],
          risks: (rRes.data || []).map((r) => ({
            id: r.id, title: r.title, category: r.category, likelihood: r.likelihood, impact: r.impact, mitigationPlan: r.mitigation_plan, owner: r.owner, status: r.status,
          })),
          compliance: (compRes.data || []).map((r) => ({
            id: r.id, authority: r.authority, obligation: r.obligation, dueDate: r.due_date, status: r.status,
          })),
          apiKeys: prev[tid]?.apiKeys || [],
          documents: prev[tid]?.documents || [],
        },
      }));
    } catch (err) {
      console.error('Supabase sync error:', err);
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
    setTimeout(() => setToast(null), 4200);
  };

  const triggerUpgradePrompt = (reasonMessage, suggestedTier = 'Starter') => {
    setUpgradeModal({
      open: true,
      reason: reasonMessage,
      billingCycle: 'Annual',
      selectedTier: suggestedTier,
      gateway: 'Paystack',
    });
  };

  const handleCompletePlanUpgrade = async (tierName, billingCycle, paymentReference) => {
    const updated = {
      ...activeTenant,
      planTier: tierName,
      billingCycle,
      subscriptionStatus: 'Active',
      lastPaymentRef: paymentReference,
    };
    await persistTenantProfile(updated);
    setUpgradeModal((prev) => ({ ...prev, open: false }));
    showToast(`Upgraded to ${tierName} (${billingCycle})! All features unlocked.`);
  };

  const handleLaunchSubscriptionCheckout = () => {
    const tierSpec = PLAN_LIMITS[upgradeModal.selectedTier];
    if (!tierSpec) return;
    const usdPrice = upgradeModal.billingCycle === 'Annual' ? tierSpec.annualUsd : tierSpec.monthlyUsd;
    const ngnAmount = Math.round(usdPrice * liveUsdToNgn);
    const ref = `ZBS-${upgradeModal.selectedTier.toUpperCase()}-${Date.now()}`;

    if (upgradeModal.gateway === 'Paystack') {
      if (hqPaymentCfg.paystackPublicKey) {
        const loadPaystack = () =>
          new Promise((resolve) => {
            if (window.PaystackPop) return resolve();
            const s = document.createElement('script');
            s.src = 'https://js.paystack.co/v1/inline.js';
            s.onload = resolve;
            document.body.appendChild(s);
          });
        loadPaystack().then(() => {
          const handler = window.PaystackPop.setup({
            key: hqPaymentCfg.paystackPublicKey,
            email: authUser.email,
            amount: ngnAmount * 100, // in kobo using today's live USD->NGN rate
            currency: 'NGN',
            ref,
            callback: (response) => {
              handleCompletePlanUpgrade(upgradeModal.selectedTier, upgradeModal.billingCycle, response.reference || ref);
            },
            onClose: () => {
              showToast('Payment window closed.', 'error');
            },
          });
          handler.openIframe();
        });
        return;
      }

      const fallbackLink =
        upgradeModal.selectedTier === 'Starter'
          ? hqPaymentCfg.paystackStarterLink
          : upgradeModal.selectedTier === 'Growth'
          ? hqPaymentCfg.paystackGrowthLink
          : hqPaymentCfg.paystackEnterpriseLink;

      if (fallbackLink) {
        window.open(fallbackLink, '_blank', 'noopener,noreferrer');
        showToast('Opened Paystack checkout in new tab.');
        return;
      }
    }

    if (upgradeModal.gateway === 'Flutterwave') {
      if (hqPaymentCfg.flutterwavePublicKey) {
        const loadFlw = () =>
          new Promise((resolve) => {
            if (window.FlutterwaveCheckout) return resolve();
            const s = document.createElement('script');
            s.src = 'https://checkout.flutterwave.com/v3.js';
            s.onload = resolve;
            document.body.appendChild(s);
          });
        loadFlw().then(() => {
          window.FlutterwaveCheckout({
            public_key: hqPaymentCfg.flutterwavePublicKey,
            tx_ref: ref,
            amount: usdPrice,
            currency: 'USD',
            customer: { email: authUser.email, name: activeTenant.legalName },
            customizations: {
              title: 'ZenBiz Studio SaaS Subscription',
              description: `${upgradeModal.selectedTier} Plan (${upgradeModal.billingCycle})`,
            },
            callback: (data) => {
              if (data.status === 'successful' || data.status === 'completed') {
                handleCompletePlanUpgrade(upgradeModal.selectedTier, upgradeModal.billingCycle, String(data.transaction_id || ref));
              }
            },
          });
        });
        return;
      }
      if (hqPaymentCfg.flutterwaveLink) {
        window.open(hqPaymentCfg.flutterwaveLink, '_blank', 'noopener,noreferrer');
        showToast('Opened Flutterwave checkout in new tab.');
        return;
      }
    }

    showToast('HQ Paystack/Flutterwave Public Key not configured yet. Add keys in HQ Company & Brand Setup.', 'error');
  };

  const shareDirectlyToWhatsApp = async ({ title, text, fileBlob, fileName, mimeType, publicUrl, phone }) => {
    try {
      if (fileBlob && navigator.canShare && navigator.share) {
        const file = new File([fileBlob], fileName || 'document.png', { type: mimeType || 'image/png' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            title: title || 'ZenBiz Studio Document',
            text,
            files: [file],
          });
          showToast('Opened share sheet — select WhatsApp to send!');
          return;
        }
      }
    } catch (err) {
      if (err?.name === 'AbortError') return;
    }

    if (fileBlob && fileName) {
      const url = URL.createObjectURL(fileBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      a.click();
      URL.revokeObjectURL(url);
    }

    const fullMsg = publicUrl ? `${text}\n\nDocument Link: ${publicUrl}` : text;
    const cleanPhone = (phone || '').replace(/[^0-9]/g, '');
    const waUrl = cleanPhone
      ? `https://wa.me/${cleanPhone}?text=${encodeURIComponent(fullMsg)}`
      : `https://wa.me/?text=${encodeURIComponent(fullMsg)}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    showToast(fileBlob ? 'File downloaded & WhatsApp opened!' : 'Opening WhatsApp...');
  };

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
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = async () => {
        // Compress image to max 500px so it saves reliably across all devices
        const maxSide = 500;
        const scale = Math.min(maxSide / img.width, maxSide / img.height, 1);
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const compressedDataUrl = canvas.toDataURL('image/png', 0.85);

        let finalUrl = compressedDataUrl;
        if (supabase) {
          const blob = await (await fetch(compressedDataUrl)).blob();
          const path = `branding/${activeTenant.id}-${field}-${Date.now()}.png`;
          const { error } = await supabase.storage
            .from('tenant-documents')
            .upload(path, blob, { contentType: 'image/png', upsert: true });
          if (!error) {
            const { data: pub } = supabase.storage.from('tenant-documents').getPublicUrl(path);
            if (pub?.publicUrl) finalUrl = pub.publicUrl;
          }
        }

        const updated = { ...activeTenant, [field]: finalUrl };
        await persistTenantProfile(updated);
        showToast('Saved permanently to Cloud! Will appear on all devices.');
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  };

  // ================= AI SCAN-TO-BOOKKEEPING =================
  const totalBookkeepingScans = (tenantData.incomeEntries?.length || 0) + (tenantData.expenses?.length || 0);
  const [scanState, setScanState] = useState({
    previewUrl: '',
    mimeType: '',
    fileName: '',
    scanning: false,
    entryType: 'Expense',
    partyName: '',
    entryDate: new Date().toISOString().split('T')[0],
    category: 'Operations',
    amount: '',
    vatAmount: '0',
    notes: '',
  });

  const handleScanReceiptFile = async (file) => {
    if (!file) return;
    if (totalBookkeepingScans >= activeLimits.maxBookkeepingScans) {
      triggerUpgradePrompt(
        `You have reached your ${activeLimits.maxBookkeepingScans}-entry AI Bookkeeping limit on the ${activeTenant.planTier} plan. Upgrade to Starter ($20/mo) or Growth ($45/mo) to continue scanning receipts.`,
        'Starter'
      );
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result;
      const base64Data = dataUrl.split(',')[1];
      const mimeType = file.type || 'image/jpeg';
      setScanState((prev) => ({
        ...prev,
        previewUrl: dataUrl,
        mimeType,
        fileName: file.name,
        scanning: true,
      }));

      try {
        if (aiVisionKey) {
          const response = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(aiVisionKey)}`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [
                      {
                        text: 'Extract bookkeeping details from this receipt, invoice, or payment credit slip. Return valid JSON with keys: entryType ("Expense" or "Income"), partyName (vendor or customer name), entryDate (YYYY-MM-DD), category (Operations, Inventory Restock, Sales Revenue, Cloud & Software, Logistics & Fuel, Marketing & Ads, or Payroll & Contractors), amount (numeric total), vatAmount (numeric VAT or 0), notes (short item summary).',
                      },
                      { inline_data: { mime_type: mimeType, data: base64Data } },
                    ],
                  },
                ],
                generationConfig: { responseMimeType: 'application/json' },
              }),
            }
          );

          const json = await response.json();
          const rawText = json?.candidates?.[0]?.content?.parts?.[0]?.text;
          if (rawText) {
            const parsed = JSON.parse(rawText);
            setScanState((prev) => ({
              ...prev,
              scanning: false,
              entryType: parsed.entryType === 'Income' ? 'Income' : 'Expense',
              partyName: parsed.partyName || file.name.replace(/\.[^/.]+$/, ''),
              entryDate: parsed.entryDate || prev.entryDate,
              category: parsed.category || 'Operations',
              amount: String(parsed.amount || ''),
              vatAmount: String(parsed.vatAmount || '0'),
              notes: parsed.notes || `Scanned from ${file.name}`,
            }));
            showToast('AI extracted receipt details — review & post to ledger!');
            return;
          }
        }

        const lowerName = file.name.toLowerCase();
        const isIncomeHint = lowerName.includes('credit') || lowerName.includes('sale') || lowerName.includes('income') || lowerName.includes('deposit');
        setScanState((prev) => ({
          ...prev,
          scanning: false,
          entryType: isIncomeHint ? 'Income' : 'Expense',
          partyName: file.name.replace(/\.[^/.]+$/, '').replace(/[_-]/g, ' '),
          notes: `Attached proof: ${file.name}`,
        }));
        showToast('Receipt attached! Confirm amount & post to Bookkeeping.');
      } catch (err) {
        console.error('Receipt scan error:', err);
        setScanState((prev) => ({ ...prev, scanning: false }));
        showToast('Receipt loaded — verify fields and save entry.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePostScannedBookkeeping = async (e) => {
    e.preventDefault();
    if (totalBookkeepingScans >= activeLimits.maxBookkeepingScans) {
      triggerUpgradePrompt(
        `Your ${activeTenant.planTier} bookkeeping limit (${activeLimits.maxBookkeepingScans} entries) is full. Upgrade to Starter ($20/mo) to continue recording income and expenses.`,
        'Starter'
      );
      return;
    }
    if (!scanState.partyName || !scanState.amount) {
      showToast('Enter Party/Vendor name and Amount.', 'error');
      return;
    }
    const amt = Number(scanState.amount) || 0;
    if (scanState.entryType === 'Income') {
      const incRecord = {
        id: `inc-${Date.now()}`,
        entryDate: scanState.entryDate,
        category: scanState.category || 'Sales Revenue',
        customer: scanState.partyName,
        description: scanState.notes || scanState.fileName || 'Scanned Income Receipt',
        amount: amt,
        receiptUrl: scanState.previewUrl,
      };
      updateTenantData((curr) => ({ ...curr, incomeEntries: [incRecord, ...(curr.incomeEntries || [])] }));
      showToast(`Income of ${formatMoney(amt, activeTenant.defaultCurrency)} posted to Profit & Loss!`);
    } else {
      const expRecord = {
        id: `exp-${Date.now()}`,
        expenseDate: scanState.entryDate,
        category: scanState.category || 'Operations',
        vendor: scanState.partyName,
        description: scanState.notes || scanState.fileName || 'Scanned Expense Receipt',
        amount: amt,
        receiptUrl: scanState.previewUrl,
      };
      updateTenantData((curr) => ({ ...curr, expenses: [expRecord, ...curr.expenses] }));
      if (supabase) {
        await supabase.from('erp_expenses').insert({
          tenant_id: activeTenant.id,
          expense_date: expRecord.expenseDate,
          category: expRecord.category,
          vendor: expRecord.vendor,
          description: expRecord.description,
          amount: expRecord.amount,
        });
      }
      showToast(`Expense of ${formatMoney(amt, activeTenant.defaultCurrency)} posted to Bookkeeping!`);
    }
    setScanState({
      previewUrl: '',
      mimeType: '',
      fileName: '',
      scanning: false,
      entryType: 'Expense',
      partyName: '',
      entryDate: new Date().toISOString().split('T')[0],
      category: 'Operations',
      amount: '',
      vatAmount: '0',
      notes: '',
    });
  };

  const handleExportBookkeepingCsv = () => {
    const rows = [['Date', 'Type', 'Party / Vendor', 'Category', 'Description', 'Amount']];
    tenantData.invoices
      .filter((i) => i.status === 'Paid')
      .forEach((i) => rows.push([i.issueDate, 'Invoice Income', i.clientCompany, 'Invoiced Sales', i.invoiceNumber, i.totalAmount]));
    (tenantData.incomeEntries || []).forEach((inc) =>
      rows.push([inc.entryDate, 'Direct Income', inc.customer, inc.category, inc.description, inc.amount])
    );
    tenantData.expenses.forEach((ex) =>
      rows.push([ex.expenseDate, 'Expense', ex.vendor, ex.category, ex.description || '', -Math.abs(Number(ex.amount || 0))])
    );
    const csvContent = rows.map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeTenant.legalName.replace(/\s+/g, '_')}_Bookkeeping_Ledger.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Bookkeeping Ledger exported as CSV!');
  };

  // ================= REAL-TIME ORDER TRACKING =================
  const [orderForm, setOrderForm] = useState({
    orderNumber: `ORD-${new Date().getFullYear()}-${String(tenantData.orders.length + 101)}`,
    customerName: '',
    customerPhone: '',
    deliveryAddress: '',
    itemSummary: '',
    totalAmount: '',
    riderOrCourier: '',
    status: 'Order Placed',
  });

  const handleCreateOrder = (e) => {
    e.preventDefault();
    if ((tenantData.orders || []).length >= activeLimits.maxOrders) {
      triggerUpgradePrompt(
        `You have reached the ${activeLimits.maxOrders}-order limit on ${activeTenant.planTier}. Upgrade to Starter ($20/mo) or Growth ($45/mo) to track more customer orders.`,
        'Starter'
      );
      return;
    }
    if (!orderForm.customerName || !orderForm.itemSummary) return;
    const newOrder = {
      id: `ord-${Date.now()}`,
      ...orderForm,
      totalAmount: Number(orderForm.totalAmount) || 0,
      updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      createdDate: new Date().toISOString().split('T')[0],
    };
    updateTenantData((curr) => ({ ...curr, orders: [newOrder, ...(curr.orders || [])] }));
    setOrderForm({
      orderNumber: `ORD-${new Date().getFullYear()}-${String((tenantData.orders || []).length + 102)}`,
      customerName: '',
      customerPhone: '',
      deliveryAddress: '',
      itemSummary: '',
      totalAmount: '',
      riderOrCourier: '',
      status: 'Order Placed',
    });
    showToast(`Order ${newOrder.orderNumber} created & live tracking active`);
  };

  const handleAdvanceOrderStage = (orderId, nextStage) => {
    updateTenantData((curr) => ({
      ...curr,
      orders: (curr.orders || []).map((o) =>
        o.id === orderId
          ? { ...o, status: nextStage, updatedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) }
          : o
      ),
    }));
    showToast(`Order status updated to "${nextStage}"`);
  };

  // ================= DOCUMENT & MEDIA STUDIO =================
  const docCanvasRef = useRef(null);
  const [docEditor, setDocEditor] = useState({
    title: '',
    sourceType: 'Device / Gallery',
    fileKind: 'none',
    rawDataUrl: '',
    overlayHeading: '',
    overlayNote: '',
    textColor: '#0f172a',
    textPosX: 40,
    textPosY: 60,
    addStamp: false,
    stampPosX: 70,
    stampPosY: 75,
    addLogo: false,
    rotation: 0,
    brightness: 100,
    contrast: 100,
    recipientPhone: '',
  });
  const [savingDoc, setSavingDoc] = useState(false);

  const handleImportDeviceFile = (file) => {
    if (!file) return;
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const reader = new FileReader();
    reader.onload = () => {
      setDocEditor((prev) => ({
        ...prev,
        title: file.name,
        sourceType: 'Device / Gallery',
        fileKind: isPdf ? 'pdf' : 'image',
        rawDataUrl: reader.result,
        rotation: 0,
        brightness: 100,
        contrast: 100,
      }));
      showToast(`Loaded "${file.name}" into Document Studio`);
    };
    reader.readAsDataURL(file);
  };

  const handleOpenGoogleDrivePicker = () => {
    if (!driveConfig.apiKey || !driveConfig.clientId) {
      showToast('Add your Google Drive API Key & Client ID in Company & Brand Setup first.', 'error');
      return;
    }
    const loadScript = (src) =>
      new Promise((resolve) => {
        if (document.querySelector(`script[src="${src}"]`)) return resolve();
        const s = document.createElement('script');
        s.src = src;
        s.onload = resolve;
        document.body.appendChild(s);
      });

    Promise.all([
      loadScript('https://apis.google.com/js/api.js'),
      loadScript('https://accounts.google.com/gsi/client'),
    ]).then(() => {
      window.gapi.load('picker', () => {
        const tokenClient = window.google.accounts.oauth2.initTokenClient({
          client_id: driveConfig.clientId,
          scope: 'https://www.googleapis.com/auth/drive.readonly',
          callback: (tokenResponse) => {
            if (!tokenResponse?.access_token) return;
            const accessToken = tokenResponse.access_token;
            const view = new window.google.picker.DocsView()
              .setIncludeFolders(true)
              .setMimeTypes('image/png,image/jpeg,image/webp,application/pdf');
            const picker = new window.google.picker.PickerBuilder()
              .addView(view)
              .setOAuthToken(accessToken)
              .setDeveloperKey(driveConfig.apiKey)
              .setCallback(async (data) => {
                if (data.action === window.google.picker.Action.PICKED) {
                  const picked = data.docs[0];
                  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${picked.id}?alt=media`, {
                    headers: { Authorization: `Bearer ${accessToken}` },
                  });
                  const blob = await res.blob();
                  const isPdf = picked.mimeType === 'application/pdf';
                  const reader = new FileReader();
                  reader.onload = () => {
                    setDocEditor((prev) => ({
                      ...prev,
                      title: picked.name,
                      sourceType: 'Google Drive',
                      fileKind: isPdf ? 'pdf' : 'image',
                      rawDataUrl: reader.result,
                      rotation: 0,
                      brightness: 100,
                      contrast: 100,
                    }));
                    showToast(`Imported "${picked.name}" from Google Drive`);
                  };
                  reader.readAsDataURL(blob);
                }
              })
              .build();
            picker.setVisible(true);
          },
        });
        tokenClient.requestAccessToken({ prompt: '' });
      });
    });
  };

  useEffect(() => {
    if (docEditor.fileKind !== 'image' || !docEditor.rawDataUrl || !docCanvasRef.current) return;
    const canvas = docCanvasRef.current;
    const ctx = canvas.getContext('2d');
    const baseImg = new Image();
    baseImg.crossOrigin = 'anonymous';
    baseImg.onload = () => {
      const rad = (docEditor.rotation * Math.PI) / 180;
      const swap = docEditor.rotation % 180 !== 0;
      const w = swap ? baseImg.height : baseImg.width;
      const h = swap ? baseImg.width : baseImg.height;
      const scale = Math.min(900 / w, 900 / h, 1);
      canvas.width = Math.round(w * scale);
      canvas.height = Math.round(h * scale);

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.save();
      ctx.filter = `brightness(${docEditor.brightness}%) contrast(${docEditor.contrast}%)`;
      ctx.translate(canvas.width / 2, canvas.height / 2);
      ctx.rotate(rad);
      ctx.drawImage(
        baseImg,
        (-baseImg.width * scale) / 2,
        (-baseImg.height * scale) / 2,
        baseImg.width * scale,
        baseImg.height * scale
      );
      ctx.restore();

      const tx = (docEditor.textPosX / 100) * canvas.width;
      const ty = (docEditor.textPosY / 100) * canvas.height;
      if (docEditor.overlayHeading) {
        ctx.font = 'bold 26px sans-serif';
        ctx.fillStyle = docEditor.textColor;
        ctx.fillText(docEditor.overlayHeading, tx, ty);
      }
      if (docEditor.overlayNote) {
        ctx.font = '16px sans-serif';
        ctx.fillStyle = docEditor.textColor;
        docEditor.overlayNote.split('\n').forEach((line, idx) => {
          ctx.fillText(line, tx, ty + 28 + idx * 22);
        });
      }

      if (docEditor.addLogo && activeTenant.logoUrl) {
        const logoImg = new Image();
        logoImg.crossOrigin = 'anonymous';
        logoImg.onload = () => {
          const lw = Math.min(110, canvas.width * 0.18);
          const lh = (logoImg.height / logoImg.width) * lw;
          ctx.drawImage(logoImg, 24, 24, lw, lh);
        };
        logoImg.src = activeTenant.logoUrl;
      }

      if (docEditor.addStamp && activeTenant.stampUrl) {
        const stampImg = new Image();
        stampImg.crossOrigin = 'anonymous';
        stampImg.onload = () => {
          const sw = Math.min(140, canvas.width * 0.22);
          const sh = (stampImg.height / stampImg.width) * sw;
          const sx = (docEditor.stampPosX / 100) * (canvas.width - sw);
          const sy = (docEditor.stampPosY / 100) * (canvas.height - sh);
          ctx.drawImage(stampImg, sx, sy, sw, sh);
        };
        stampImg.src = activeTenant.stampUrl;
      }
    };
    baseImg.src = docEditor.rawDataUrl;
  }, [docEditor, activeTenant.logoUrl, activeTenant.stampUrl]);

  const getEditedDocumentBlob = async () => {
    if (docEditor.fileKind === 'image' && docCanvasRef.current) {
      return new Promise((resolve) => docCanvasRef.current.toBlob((blob) => resolve(blob), 'image/png'));
    }
    if (docEditor.rawDataUrl) {
      const res = await fetch(docEditor.rawDataUrl);
      return await res.blob();
    }
    return null;
  };

  const handleSaveEditedDocumentToVault = async () => {
    if (!docEditor.rawDataUrl) {
      showToast('Upload or import a file first.', 'error');
      return;
    }
    setSavingDoc(true);
    try {
      const blob = await getEditedDocumentBlob();
      const isImage = docEditor.fileKind === 'image';
      const cleanName = (docEditor.title || `document-${Date.now()}`).replace(/[^a-zA-Z0-9._-]/g, '_');
      const finalFileName = isImage && !cleanName.toLowerCase().endsWith('.png') ? `${cleanName}.png` : cleanName;
      let publicUrl = '';

      if (supabase && blob) {
        const storagePath = `${activeTenant.id}/${Date.now()}-${finalFileName}`;
        const { error } = await supabase.storage.from('tenant-documents').upload(storagePath, blob, {
          contentType: isImage ? 'image/png' : 'application/pdf',
          upsert: true,
        });
        if (!error) {
          const { data: pub } = supabase.storage.from('tenant-documents').getPublicUrl(storagePath);
          publicUrl = pub?.publicUrl || '';
        }
      }

      const dataUrl = isImage && docCanvasRef.current ? docCanvasRef.current.toDataURL('image/png') : docEditor.rawDataUrl;
      const savedDoc = {
        id: `doc-${Date.now()}`,
        title: finalFileName,
        sourceType: docEditor.sourceType,
        fileKind: docEditor.fileKind,
        publicUrl,
        dataUrl: publicUrl ? '' : dataUrl,
        overlayHeading: docEditor.overlayHeading,
        overlayNote: docEditor.overlayNote,
        stamped: docEditor.addStamp,
        createdAt: new Date().toISOString().split('T')[0],
      };

      updateTenantData((curr) => ({ ...curr, documents: [savedDoc, ...(curr.documents || [])] }));
      showToast(publicUrl ? 'Saved to Private Cloud Vault & ready for WhatsApp!' : 'Saved to Local Workspace Vault');
    } finally {
      setSavingDoc(false);
    }
  };

  const handleWhatsAppShareCurrentDoc = async () => {
    const blob = await getEditedDocumentBlob();
    if (!blob) {
      showToast('Select or edit a document first before sharing.', 'error');
      return;
    }
    const isImage = docEditor.fileKind === 'image';
    const fileName = isImage ? `${(docEditor.title || 'document').replace(/\.[^/.]+$/, '')}-edited.png` : (docEditor.title || 'document.pdf');
    await shareDirectlyToWhatsApp({
      title: fileName,
      text: `Hello, please find "${fileName}" shared from ${activeTenant.legalName} via ZenBiz Studio.${docEditor.overlayHeading ? `\n${docEditor.overlayHeading}` : ''}`,
      fileBlob: blob,
      fileName,
      mimeType: isImage ? 'image/png' : 'application/pdf',
      phone: docEditor.recipientPhone,
    });
  };

  // ================= QUOTES, INVOICES & BUSINESS PLANS =================
  const nextQuoteNum = `QT-${new Date().getFullYear()}-${String(tenantData.quotes.length + 1).padStart(3, '0')}`;
  const [quoteForm, setQuoteForm] = useState({
    theme: 'classic',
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
    theme: 'classic',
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
    // Account 1: Primary Local Bank Account
    bankName: activeTenant.bankName || '',
    accountName: activeTenant.accountName || activeTenant.legalName,
    accountNumber: activeTenant.accountNumber || '',
    // Account 2: International / Flutterwave / Paystack Permanent Account
    showIntlAccount: Boolean(activeTenant.intlAccountNumberOrLink || activeTenant.intlBankOrProvider),
    intlAccountLabel: activeTenant.intlAccountLabel || 'International / Flutterwave / Paystack Account',
    intlBankOrProvider: activeTenant.intlBankOrProvider || '',
    intlAccountName: activeTenant.intlAccountName || activeTenant.legalName,
    intlAccountNumberOrLink: activeTenant.intlAccountNumberOrLink || '',
    // Account 3: Additional Settlement Account
    showExtraAccount: Boolean(activeTenant.extraAccountNumber || activeTenant.extraBankName),
    extraAccountLabel: activeTenant.extraAccountLabel || 'Additional Account',
    extraBankName: activeTenant.extraBankName || '',
    extraAccountName: activeTenant.extraAccountName || '',
    extraAccountNumber: activeTenant.extraAccountNumber || '',
    notes: 'Payment due within 7 days. Please quote the invoice number on bank transfers.',
    status: 'Pending',
  });

  useEffect(() => {
    setQuoteForm((prev) => ({
      ...prev,
      quoteNumber: `QT-${new Date().getFullYear()}-${String(tenantData.quotes.length + 1).padStart(3, '0')}`,
      currency: activeTenant.defaultCurrency || 'NGN',
      vatRate: activeTenant.vatRate ?? 7.5,
    }));
    setInvForm((prev) => ({
      ...prev,
      invoiceNumber: `INV-${new Date().getFullYear()}-${String(tenantData.invoices.length + 1).padStart(3, '0')}`,
      currency: activeTenant.defaultCurrency || 'NGN',
      vatRate: activeTenant.vatRate ?? 7.5,
      bankName: activeTenant.bankName || '',
      accountName: activeTenant.accountName || activeTenant.legalName,
      accountNumber: activeTenant.accountNumber || '',
      showIntlAccount: Boolean(activeTenant.intlAccountNumberOrLink || activeTenant.intlBankOrProvider),
      intlAccountLabel: activeTenant.intlAccountLabel || 'International / Flutterwave / Paystack Account',
      intlBankOrProvider: activeTenant.intlBankOrProvider || '',
      intlAccountName: activeTenant.intlAccountName || activeTenant.legalName,
      intlAccountNumberOrLink: activeTenant.intlAccountNumberOrLink || '',
      showExtraAccount: Boolean(activeTenant.extraAccountNumber || activeTenant.extraBankName),
      extraAccountLabel: activeTenant.extraAccountLabel || 'Additional Account',
      extraBankName: activeTenant.extraBankName || '',
      extraAccountName: activeTenant.extraAccountName || '',
      extraAccountNumber: activeTenant.extraAccountNumber || '',
    }));
    setActivePlan(null);
  }, [activeTenant.id]);

  const [planIntake, setPlanIntake] = useState({
    theme: 'teal',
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
    const paidInvoices = tenantData.invoices.filter((i) => i.status === 'Paid').reduce((s, i) => s + Number(i.totalAmount || 0), 0);
    const scannedIncome = (tenantData.incomeEntries || []).reduce((s, inc) => s + Number(inc.amount || 0), 0);
    const totalIncome = paidInvoices + scannedIncome;
    const pendingRev = tenantData.invoices.filter((i) => i.status !== 'Paid').reduce((s, i) => s + Number(i.totalAmount || 0), 0);
    const openQuotesVal = tenantData.quotes.filter((q) => q.status !== 'Converted').reduce((s, q) => s + Number(q.totalAmount || 0), 0);
    const totalExpenses = tenantData.expenses.reduce((s, e) => s + Number(e.amount || 0), 0);
    const netProfit = totalIncome - totalExpenses;
    const highRisks = tenantData.risks.filter((r) => Number(r.likelihood) * Number(r.impact) >= 15 && r.status !== 'Closed').length;
    const lowStock = tenantData.catalog.filter((c) => c.itemType === 'Product' && Number(c.stockQty) <= Number(c.reorderLevel)).length;
    const activeOrders = (tenantData.orders || []).filter((o) => o.status !== 'Delivered').length;
    return { totalIncome, pendingRev, openQuotesVal, totalExpenses, netProfit, highRisks, lowStock, activeOrders };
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
    setNewTenantForm({ legalName: '', tradingName: '', rcNumber: '', email: '', address: '', defaultCurrency: 'NGN', planTier: 'Starter' });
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
    setInvForm((prev) => ({
      ...prev,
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
      notes: `Converted from Approved Quote ${quote.quoteNumber}.`,
      status: 'Pending',
    }));
    updateTenantData((curr) => ({
      ...curr,
      quotes: curr.quotes.map((q) => (q.id === quote.id ? { ...q, status: 'Converted' } : q)),
    }));
    setActiveTab('invoices');
    showToast(`Quote ${quote.quoteNumber} loaded into Invoice Builder`);
  };

  const handleSaveInvoice = async () => {
    if (tenantData.invoices.length >= activeLimits.maxInvoices) {
      triggerUpgradePrompt(
        `You have reached your ${activeLimits.maxInvoices}-invoice limit on the ${activeTenant.planTier} plan. Upgrade to Starter ($20/mo) or Growth ($45/mo) for more invoices.`,
        'Starter'
      );
      return;
    }
    if (!invForm.clientCompany && !invForm.clientName) {
      showToast('Enter Client Name or Client Company before saving invoice.', 'error');
      return;
    }

    await persistTenantProfile({
      ...activeTenant,
      bankName: invForm.bankName || activeTenant.bankName,
      accountName: invForm.accountName || activeTenant.accountName,
      accountNumber: invForm.accountNumber || activeTenant.accountNumber,
      intlAccountLabel: invForm.intlAccountLabel,
      intlBankOrProvider: invForm.intlBankOrProvider,
      intlAccountName: invForm.intlAccountName,
      intlAccountNumberOrLink: invForm.intlAccountNumberOrLink,
      extraAccountLabel: invForm.extraAccountLabel,
      extraBankName: invForm.extraBankName,
      extraAccountName: invForm.extraAccountName,
      extraAccountNumber: invForm.extraAccountNumber,
    });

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
      bankName: invForm.bankName,
      accountName: invForm.accountName,
      accountNumber: invForm.accountNumber,
      intlAccountLabel: invForm.showIntlAccount ? invForm.intlAccountLabel : '',
      intlBankOrProvider: invForm.showIntlAccount ? invForm.intlBankOrProvider : '',
      intlAccountName: invForm.showIntlAccount ? invForm.intlAccountName : '',
      intlAccountNumberOrLink: invForm.showIntlAccount ? invForm.intlAccountNumberOrLink : '',
      extraAccountLabel: invForm.showExtraAccount ? invForm.extraAccountLabel : '',
      extraBankName: invForm.showExtraAccount ? invForm.extraBankName : '',
      extraAccountName: invForm.showExtraAccount ? invForm.extraAccountName : '',
      extraAccountNumber: invForm.showExtraAccount ? invForm.extraAccountNumber : '',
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
        notes: record.notes,
      });
    }
    showToast(`Invoice ${record.invoiceNumber} issued & saved`);
  };

  const handleGenerateBusinessPlan = async () => {
    if (tenantData.plans.length >= activeLimits.maxPlans) {
      triggerUpgradePrompt(
        `You have used your ${activeLimits.maxPlans} AI Business Plan allowance on ${activeTenant.planTier}. Upgrade to Starter ($20/mo) or Growth ($45/mo) to generate more plans.`,
        'Growth'
      );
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
        theme: planIntake.theme,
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
                <p className="text-xs text-indigo-400 font-medium">AI Bookkeeping • Invoices • Orders • ERP • ERM</p>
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

  const activeInvTheme = DOC_THEMES[invForm.theme] || DOC_THEMES.classic;
  const activeQuoteTheme = DOC_THEMES[quoteForm.theme] || DOC_THEMES.classic;
  const activePlanTheme = DOC_THEMES[activePlan?.theme || planIntake.theme] || DOC_THEMES.teal;

  return (
    <div className={`min-h-screen flex font-sans ${darkMode ? 'dark bg-slate-950 text-slate-100' : 'bg-slate-50 text-slate-900'}`}>
      <style>{`
        .dark main { background-color: #020617; color: #f1f5f9; }
        .dark main .bg-white { background-color: #0f172a !important; color: #f1f5f9; }
        .dark main .bg-slate-50, .dark main .bg-slate-100 { background-color: #1e293b !important; }
        .dark main .border-slate-200, .dark main .border-slate-300, .dark main .border-slate-100 { border-color: #334155 !important; }
        .dark main .text-slate-900, .dark main .text-slate-800, .dark main .text-slate-700 { color: #f1f5f9 !important; }
        .dark main .text-slate-600, .dark main .text-slate-500 { color: #94a3b8 !important; }
        .dark main input, .dark main select, .dark main textarea { background-color: #1e293b !important; color: #f8fafc !important; border-color: #475569 !important; }
        .dark #printable-document, .dark #printable-document * { background-color: #ffffff !important; color: #0f172a !important; }
        @media print {
          body * { visibility: hidden; }
          #printable-document, #printable-document * { visibility: visible; }
          #printable-document { position: absolute; left: 0; top: 0; width: 100%; box-shadow: none !important; border: none !important; background: #ffffff !important; color: #0f172a !important; }
}
@media (max-width: 767px) {
  .zenbiz-sidebar {
    position: fixed !important;
    top: 0;
    left: 0;
    bottom: 0;
    z-index: 60 !important;
    transform: translateX(-100%);
    transition: transform 0.25s ease-in-out;
  }
  .zenbiz-sidebar.open {
    transform: translateX(0);
  }
  .zenbiz-mobile-bar {
    display: flex !important;
  }
  main {
    padding-top: 4.25rem !important;
  }
}
`}</style>

{toast && (
  <div className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg text-sm font-medium flex items-center gap-2 text-white ${toast.type === 'error' ? 'bg-rose-600' : 'bg-slate-900'}`}>
    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
    <span>{toast.msg}</span>
  </div>
)}

{mobileMenuOpen && (
  <div
    onClick={() => setMobileMenuOpen(false)}
    className="fixed inset-0 bg-black/60 z-50 md:hidden"
  />
)}

<div
  style={{ display: 'none' }}
  className="zenbiz-mobile-bar fixed top-0 left-0 right-0 z-40 h-14 bg-slate-950 text-white px-4 items-center justify-between border-b border-slate-800"
>
  <button
    type="button"
    onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
    className="px-3 py-1.5 rounded-lg bg-slate-800 text-white font-bold text-lg"
  >
    {mobileMenuOpen ? '✕' : '☰'}
  </button>
  <span className="font-bold text-sm tracking-tight">ZenBiz Studio</span>
  <div className="w-8" />
</div>

<aside
  onClick={(e) => {
    if (e.target.closest('button') && !e.target.closest('select')) {
      setMobileMenuOpen(false);
    }
  }}
  className={`zenbiz-sidebar w-64 bg-slate-950 text-slate-200 flex flex-col shrink-0 border-r border-slate-800 ${mobileMenuOpen ? 'open' : ''}`}
>
   
        <div className="p-5 border-b border-slate-800">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              {activeTenant.logoUrl ? (
                <img src={activeTenant.logoUrl} alt="Logo" className="w-9 h-9 rounded-lg bg-white p-1 object-contain shrink-0" />
              ) : (
                <div className="w-9 h-9 rounded-lg bg-indigo-600 flex items-center justify-center font-bold text-white shrink-0">Z</div>
              )}
              <div>
                <div className="font-bold text-white text-sm tracking-tight">ZenBiz Studio</div>
                <div className="text-[11px] text-indigo-400 font-medium">{isSuperAdmin ? 'Super Admin HQ' : activeTenant.planTier}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setDarkMode(!darkMode)}
              title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-amber-300"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4 text-slate-300" />}
            </button>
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

          {!isSuperAdmin && activeTenant.planTier !== 'Enterprise' && (
            <button
              type="button"
              onClick={() =>
                triggerUpgradePrompt(
                  'Unlock higher limits, unlimited AI receipt scanning, and full ERP/ERM capabilities.',
                  activeTenant.planTier === 'Free Trial' ? 'Starter' : activeTenant.planTier === 'Starter' ? 'Growth' : 'Enterprise'
                )
              }
              className="mt-3 w-full py-2 px-3 rounded-lg bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-600 hover:to-orange-600 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow"
            >
              <Crown className="w-3.5 h-3.5" /> Upgrade Plan (Save 20% Yearly)
            </button>
          )}
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto text-xs font-medium">
          {[
            { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard },
            { id: 'bookkeeping', label: 'AI Bookkeeping Scanner', icon: ScanLine },
            { id: 'orders', label: 'Real-Time Orders', icon: Truck },
            { id: 'quotes', label: 'Auto Quote Maker', icon: FileCheck2 },
            { id: 'invoices', label: 'Company Invoices', icon: FileText },
            { id: 'documents', label: 'Document & Media Studio', icon: FolderOpen },
            { id: 'plans', label: 'AI Business Plan Studio', icon: Sparkles },
            { id: 'erp', label: 'ERP Catalog & Expenses', icon: Package, locked: !activeLimits.erpEnabled },
            { id: 'erm', label: 'ERM Risk & Compliance', icon: ShieldAlert, locked: !activeLimits.ermEnabled },
            { id: 'clients', label: 'Client CRM Directory', icon: Users },
            { id: 'developers', label: 'Developer API Keys', icon: Key, locked: !activeLimits.apiEnabled },
            ...(isSuperAdmin ? [{ id: 'tenants', label: 'SaaS Reseller Admin', icon: Layers }] : []),
            { id: 'settings', label: 'Company & Brand Setup', icon: Settings },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  if (item.locked && !isSuperAdmin) {
                    triggerUpgradePrompt(
                      `${item.label} is available on ${item.id === 'erp' ? 'Starter ($20/mo) & Growth' : 'Enterprise ($85/mo)'} plans. Upgrade now to unlock this module.`,
                      item.id === 'erp' ? 'Starter' : 'Enterprise'
                    );
                    return;
                  }
                  setActiveTab(item.id);
                }}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition ${
                  active ? 'bg-indigo-600 text-white shadow-sm' : 'text-slate-300 hover:bg-slate-900 hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4" />
                  {item.label}
                </span>
                {item.locked && !isSuperAdmin && <Lock className="w-3 h-3 text-amber-400" />}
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
        {activeTenant.planTier === 'Free Trial' && !isSuperAdmin && (
          <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-300 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="text-amber-950 font-medium">
              <span className="font-bold">Free Trial Mode:</span> {tenantData.invoices.length}/{activeLimits.maxInvoices} Invoices used • {totalBookkeepingScans}/{activeLimits.maxBookkeepingScans} AI Scans used. Upgrade to Starter ($20/mo or $192/yr) to remove trial caps.
            </div>
            <button
              onClick={() => triggerUpgradePrompt('Choose a Monthly or Annual plan (Save 20% on Annual) to unlock full limits.', 'Starter')}
              className="px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-bold flex items-center gap-1.5"
            >
              <Crown className="w-3.5 h-3.5" /> View Plans & Upgrade
            </button>
          </div>
        )}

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
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2.5 py-1.5 text-[11px] font-semibold bg-slate-100 text-slate-700 rounded-lg border border-slate-200">
              Live FX: $1 = ₦{liveUsdToNgn.toLocaleString('en-US')}
            </span>
            <button onClick={() => setDarkMode(!darkMode)} className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
              {darkMode ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <button onClick={() => setActiveTab('bookkeeping')} className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
              <ScanLine className="w-3.5 h-3.5 text-emerald-600" /> Scan Receipt
            </button>
            <button onClick={() => setActiveTab('orders')} className="px-3 py-2 text-xs font-medium bg-white border border-slate-200 rounded-lg hover:bg-slate-50 flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-indigo-600" /> Track Orders
            </button>
            <button onClick={() => setActiveTab('invoices')} className="px-3 py-2 text-xs font-medium bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
              + New Invoice
            </button>
          </div>
        </div>

        {/* AI SCAN-TO-BOOKKEEPING MODULE */}
        {activeTab === 'bookkeeping' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-5 bg-white p-6 rounded-xl border border-slate-200 space-y-4 text-xs">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-bold text-base flex items-center gap-2">
                      <ScanLine className="w-4 h-4 text-emerald-600" /> AI Scan-to-Bookkeeping
                    </h2>
                    <p className="text-slate-500 mt-0.5">
                      Snap or upload any receipt, supplier bill, or credit alert ({totalBookkeepingScans}
                      {Number.isFinite(activeLimits.maxBookkeepingScans) ? `/${activeLimits.maxBookkeepingScans}` : ''} used).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportBookkeepingCsv}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold flex items-center gap-1.5"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5" /> Export CSV
                  </button>
                </div>

                <label className="cursor-pointer p-5 rounded-xl border-2 border-dashed border-emerald-400 bg-emerald-50/50 hover:bg-emerald-50 flex flex-col items-center justify-center text-center gap-1.5">
                  <Upload className="w-6 h-6 text-emerald-600" />
                  <span className="font-bold text-sm text-emerald-900">
                    {scanState.scanning ? 'AI Reading Receipt & Extracting Figures...' : 'Scan / Upload Receipt or Credit Slip'}
                  </span>
                  <span className="text-[11px] text-emerald-700">Supports Camera Photo, Gallery Image (JPG/PNG), or PDF</span>
                  <input
                    type="file"
                    accept="image/*,.pdf"
                    capture="environment"
                    onChange={(e) => handleScanReceiptFile(e.target.files?.[0])}
                    className="hidden"
                  />
                </label>

                <form onSubmit={handlePostScannedBookkeeping} className="space-y-3 pt-2">
                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Bookkeeping Entry Type *</label>
                      <select
                        value={scanState.entryType}
                        onChange={(e) => setScanState({ ...scanState, entryType: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 font-semibold"
                      >
                        <option value="Expense">Expense (Money Out)</option>
                        <option value="Income">Income (Money In)</option>
                      </select>
                    </div>
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Date *</label>
                      <input
                        type="date"
                        value={scanState.entryDate}
                        onChange={(e) => setScanState({ ...scanState, entryDate: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">
                        {scanState.entryType === 'Income' ? 'Customer / Payer *' : 'Vendor / Merchant *'}
                      </label>
                      <input
                        required
                        placeholder="e.g. TotalEnergies / Client Name"
                        value={scanState.partyName}
                        onChange={(e) => setScanState({ ...scanState, partyName: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Category</label>
                      <select
                        value={scanState.category}
                        onChange={(e) => setScanState({ ...scanState, category: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2"
                      >
                        <option value="Operations">Operations</option>
                        <option value="Sales Revenue">Sales Revenue</option>
                        <option value="Inventory Restock">Inventory Restock</option>
                        <option value="Logistics & Fuel">Logistics & Fuel</option>
                        <option value="Cloud & Software">Cloud & Software</option>
                        <option value="Marketing & Ads">Marketing & Ads</option>
                        <option value="Payroll & Contractors">Payroll & Contractors</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Total Amount ({activeTenant.defaultCurrency}) *</label>
                      <input
                        required
                        type="number"
                        step="0.01"
                        placeholder="0.00"
                        value={scanState.amount}
                        onChange={(e) => setScanState({ ...scanState, amount: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2 font-bold"
                      />
                    </div>
                    <div>
                      <label className="font-semibold text-slate-600 block mb-1">Extracted Notes / Items</label>
                      <input
                        placeholder="Receipt description"
                        value={scanState.notes}
                        onChange={(e) => setScanState({ ...scanState, notes: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className={`w-full py-2.5 text-white rounded-lg font-semibold ${
                      scanState.entryType === 'Income' ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-indigo-600 hover:bg-indigo-700'
                    }`}
                  >
                    Post {scanState.entryType} to Profit & Loss Ledger
                  </button>
                </form>
              </div>

              <div className="xl:col-span-7 bg-white p-6 rounded-xl border border-slate-200 space-y-4 text-xs">
                <div className="grid grid-cols-3 gap-3">
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200">
                    <div className="text-emerald-700 font-semibold">Total Booked Income</div>
                    <div className="text-lg font-black text-emerald-900 mt-0.5">{formatMoney(kpis.totalIncome, activeTenant.defaultCurrency)}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200">
                    <div className="text-rose-700 font-semibold">Total Booked Expenses</div>
                    <div className="text-lg font-black text-rose-900 mt-0.5">{formatMoney(kpis.totalExpenses, activeTenant.defaultCurrency)}</div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-indigo-50 border border-indigo-200">
                    <div className="text-indigo-700 font-semibold">Net Operating Profit</div>
                    <div className="text-lg font-black text-indigo-900 mt-0.5">{formatMoney(kpis.netProfit, activeTenant.defaultCurrency)}</div>
                  </div>
                </div>

                {scanState.previewUrl && (
                  <div className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center gap-3">
                    {scanState.mimeType.includes('pdf') ? (
                      <div className="px-3 py-2 bg-rose-100 text-rose-700 rounded font-bold">PDF Receipt Attached</div>
                    ) : (
                      <img src={scanState.previewUrl} alt="Receipt Preview" className="h-20 w-20 object-cover rounded-lg border" />
                    )}
                    <div>
                      <div className="font-bold text-slate-900">{scanState.fileName}</div>
                      <div className="text-slate-500">Proof will be saved with this bookkeeping record for tax & audit trail.</div>
                    </div>
                  </div>
                )}

                <div className="space-y-2">
                  <div className="font-bold text-sm text-slate-900">Recent Bookkeeping Entries (Income & Expenses)</div>
                  <div className="divide-y divide-slate-100 max-h-[340px] overflow-y-auto">
                    {[
                      ...(tenantData.incomeEntries || []).map((inc) => ({
                        id: inc.id,
                        date: inc.entryDate,
                        type: 'Income',
                        party: inc.customer,
                        category: inc.category,
                        notes: inc.description,
                        amount: inc.amount,
                      })),
                      ...tenantData.expenses.map((ex) => ({
                        id: ex.id,
                        date: ex.expenseDate,
                        type: 'Expense',
                        party: ex.vendor,
                        category: ex.category,
                        notes: ex.description,
                        amount: ex.amount,
                      })),
                    ]
                      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
                      .map((row) => (
                        <div key={row.id} className="py-2.5 flex items-center justify-between gap-2">
                          <div>
                            <div className="font-bold">
                              <span className={`px-2 py-0.5 rounded text-[10px] mr-1.5 ${row.type === 'Income' ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                                {row.type}
                              </span>
                              {row.party}
                            </div>
                            <div className="text-slate-500 mt-0.5">{row.date} • {row.category} {row.notes ? `• ${row.notes}` : ''}</div>
                          </div>
                          <div className={`font-bold ${row.type === 'Income' ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {row.type === 'Income' ? '+' : '-'}{formatMoney(row.amount, activeTenant.defaultCurrency)}
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* REAL-TIME ORDER TRACKING MODULE */}
        {activeTab === 'orders' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
            <form onSubmit={handleCreateOrder} className="xl:col-span-4 bg-white p-6 rounded-xl border border-slate-200 space-y-3 text-xs h-fit">
              <h2 className="font-bold text-base flex items-center gap-2">
                <Truck className="w-4 h-4 text-indigo-600" /> Create Live Tracked Order
              </h2>
              <input
                required
                placeholder="Order Number"
                value={orderForm.orderNumber}
                onChange={(e) => setOrderForm({ ...orderForm, orderNumber: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 font-semibold"
              />
              <input
                required
                placeholder="Customer Name *"
                value={orderForm.customerName}
                onChange={(e) => setOrderForm({ ...orderForm, customerName: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <input
                placeholder="Customer WhatsApp Number (e.g. 2348012345678)"
                value={orderForm.customerPhone}
                onChange={(e) => setOrderForm({ ...orderForm, customerPhone: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <input
                required
                placeholder="Ordered Items / Package *"
                value={orderForm.itemSummary}
                onChange={(e) => setOrderForm({ ...orderForm, itemSummary: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <input
                placeholder="Delivery Address"
                value={orderForm.deliveryAddress}
                onChange={(e) => setOrderForm({ ...orderForm, deliveryAddress: e.target.value })}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  placeholder="Order Value"
                  value={orderForm.totalAmount}
                  onChange={(e) => setOrderForm({ ...orderForm, totalAmount: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  placeholder="Dispatch Rider / Courier"
                  value={orderForm.riderOrCourier}
                  onChange={(e) => setOrderForm({ ...orderForm, riderOrCourier: e.target.value })}
                  className="border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
              <button type="submit" className="w-full py-2.5 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700">
                Launch Live Order Tracker
              </button>
            </form>

            <div className="xl:col-span-8 bg-white p-6 rounded-xl border border-slate-200 space-y-4 text-xs">
              <div>
                <h2 className="font-bold text-base">Real-Time Fulfillment & Dispatch Board ({(tenantData.orders || []).length})</h2>
                <p className="text-slate-500">Click any stage pill to update order status in real time and notify the customer on WhatsApp.</p>
              </div>

              {(tenantData.orders || []).length === 0 ? (
                <div className="p-10 text-center text-slate-500">No active orders yet. Create an order on the left to track live dispatch stages.</div>
              ) : (
                <div className="space-y-3">
                  {tenantData.orders.map((ord) => {
                    const currentIdx = ORDER_STAGES.indexOf(ord.status);
                    return (
                      <div key={ord.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50/60 space-y-3">
                        <div className="flex flex-wrap justify-between items-start gap-2">
                          <div>
                            <div className="font-bold text-sm text-slate-900">
                              {ord.orderNumber} • {ord.customerName}
                            </div>
                            <div className="text-slate-600 mt-0.5">
                              Items: <span className="font-semibold">{ord.itemSummary}</span> ({formatMoney(ord.totalAmount, activeTenant.defaultCurrency)})
                            </div>
                            {ord.deliveryAddress && <div className="text-slate-500">Address: {ord.deliveryAddress} {ord.riderOrCourier ? `• Rider: ${ord.riderOrCourier}` : ''}</div>}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="text-[11px] text-slate-400">Updated {ord.updatedAt}</span>
                            <button
                              type="button"
                              onClick={() =>
                                shareDirectlyToWhatsApp({
                                  phone: ord.customerPhone,
                                  text: `*LIVE ORDER UPDATE (${ord.orderNumber})*\nHello ${ord.customerName}, your order from *${activeTenant.legalName}* is currently: *${ord.status.toUpperCase()}*.\n\nItems: ${ord.itemSummary}${ord.riderOrCourier ? `\nDispatch Rider: ${ord.riderOrCourier}` : ''}${ord.deliveryAddress ? `\nDelivery Address: ${ord.deliveryAddress}` : ''}`,
                                })
                              }
                              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center gap-1"
                            >
                              <Share2 className="w-3.5 h-3.5" /> WhatsApp Update
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {ORDER_STAGES.map((stage, idx) => {
                            const done = idx <= currentIdx;
                            return (
                              <button
                                key={stage}
                                type="button"
                                onClick={() => handleAdvanceOrderStage(ord.id, stage)}
                                className={`py-2 px-2.5 rounded-lg border text-[11px] font-semibold transition ${
                                  done
                                    ? 'bg-indigo-600 text-white border-indigo-600'
                                    : 'bg-white text-slate-500 border-slate-200 hover:border-indigo-400'
                                }`}
                              >
                                {idx + 1}. {stage}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* DOCUMENT & MEDIA STUDIO */}
        {activeTab === 'documents' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              <div className="xl:col-span-5 bg-white p-6 rounded-xl border border-slate-200 space-y-4 text-xs">
                <div>
                  <h2 className="font-bold text-base text-slate-900">Import, Edit & Share Documents</h2>
                  <p className="text-slate-500 mt-0.5">
                    Import any image or PDF from your gallery, computer files, or Google Drive, stamp/annotate it, save to your private vault, or share directly on WhatsApp.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <label className="cursor-pointer p-3 rounded-xl border-2 border-dashed border-indigo-300 bg-indigo-50/60 hover:bg-indigo-50 flex flex-col items-center justify-center text-center gap-1.5">
                    <Upload className="w-5 h-5 text-indigo-600" />
                    <span className="font-bold text-indigo-900">Gallery / Local File</span>
                    <span className="text-[11px] text-indigo-600">JPG, PNG, WEBP, or PDF</span>
                    <input
                      type="file"
                      accept="image/*,.pdf"
                      onChange={(e) => handleImportDeviceFile(e.target.files?.[0])}
                      className="hidden"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={handleOpenGoogleDrivePicker}
                    className="p-3 rounded-xl border-2 border-dashed border-emerald-300 bg-emerald-50/60 hover:bg-emerald-50 flex flex-col items-center justify-center text-center gap-1.5"
                  >
                    <ExternalLink className="w-5 h-5 text-emerald-600" />
                    <span className="font-bold text-emerald-900">Import from Google Drive</span>
                    <span className="text-[11px] text-emerald-700">Pick PDF or Photo from Drive</span>
                  </button>
                </div>

                {docEditor.rawDataUrl && (
                  <div className="space-y-3 pt-3 border-t border-slate-200">
                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Document Title</label>
                      <input
                        value={docEditor.title}
                        onChange={(e) => setDocEditor({ ...docEditor, title: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2"
                      />
                    </div>

                    {docEditor.fileKind === 'image' && (
                      <>
                        <div className="grid grid-cols-3 gap-2">
                          <button
                            type="button"
                            onClick={() => setDocEditor((p) => ({ ...p, rotation: (p.rotation + 90) % 360 }))}
                            className="py-2 px-2.5 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 font-semibold flex items-center justify-center gap-1"
                          >
                            <RotateCw className="w-3.5 h-3.5" /> Rotate 90°
                          </button>
                          <button
                            type="button"
                            onClick={() => setDocEditor((p) => ({ ...p, addStamp: !p.addStamp }))}
                            className={`py-2 px-2.5 rounded-lg border font-semibold flex items-center justify-center gap-1 ${
                              docEditor.addStamp ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-300 bg-slate-50'
                            }`}
                          >
                            <Stamp className="w-3.5 h-3.5" /> {docEditor.addStamp ? 'Stamp ON' : 'Add Stamp'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setDocEditor((p) => ({ ...p, addLogo: !p.addLogo }))}
                            className={`py-2 px-2.5 rounded-lg border font-semibold flex items-center justify-center gap-1 ${
                              docEditor.addLogo ? 'bg-indigo-600 text-white border-indigo-600' : 'border-slate-300 bg-slate-50'
                            }`}
                          >
                            <Building2 className="w-3.5 h-3.5" /> {docEditor.addLogo ? 'Logo ON' : 'Add Logo'}
                          </button>
                        </div>

                        <div className="grid grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] text-slate-600 font-medium">Brightness ({docEditor.brightness}%)</label>
                            <input
                              type="range"
                              min="50"
                              max="150"
                              value={docEditor.brightness}
                              onChange={(e) => setDocEditor({ ...docEditor, brightness: Number(e.target.value) })}
                              className="w-full"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] text-slate-600 font-medium">Contrast ({docEditor.contrast}%)</label>
                            <input
                              type="range"
                              min="50"
                              max="160"
                              value={docEditor.contrast}
                              onChange={(e) => setDocEditor({ ...docEditor, contrast: Number(e.target.value) })}
                              className="w-full"
                            />
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
                          <div className="font-semibold text-slate-800 flex items-center gap-1.5">
                            <Type className="w-3.5 h-3.5 text-indigo-600" /> Add Text / Approval Note
                          </div>
                          <div className="grid grid-cols-4 gap-2">
                            <input
                              placeholder="Heading / Stamp Text (e.g. APPROVED)"
                              value={docEditor.overlayHeading}
                              onChange={(e) => setDocEditor({ ...docEditor, overlayHeading: e.target.value })}
                              className="col-span-3 border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                            />
                            <input
                              type="color"
                              value={docEditor.textColor}
                              onChange={(e) => setDocEditor({ ...docEditor, textColor: e.target.value })}
                              className="w-full h-8 rounded border border-slate-300 cursor-pointer"
                            />
                          </div>
                          <textarea
                            rows={2}
                            placeholder="Additional notes, date, or signatory instructions..."
                            value={docEditor.overlayNote}
                            onChange={(e) => setDocEditor({ ...docEditor, overlayNote: e.target.value })}
                            className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 bg-white"
                          />
                        </div>
                      </>
                    )}

                    <div>
                      <label className="font-semibold text-slate-700 block mb-1">Client WhatsApp Number (Optional)</label>
                      <input
                        placeholder="e.g. 2348012345678"
                        value={docEditor.recipientPhone}
                        onChange={(e) => setDocEditor({ ...docEditor, recipientPhone: e.target.value })}
                        className="w-full border border-slate-300 rounded-lg px-3 py-2"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
                      <button
                        type="button"
                        onClick={handleSaveEditedDocumentToVault}
                        disabled={savingDoc}
                        className="py-2.5 px-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg font-semibold flex items-center justify-center gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" /> {savingDoc ? 'Saving...' : 'Save to Vault'}
                      </button>

                      <button
                        type="button"
                        onClick={async () => {
                          const blob = await getEditedDocumentBlob();
                          if (!blob) return;
                          const url = URL.createObjectURL(blob);
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = docEditor.fileKind === 'image' ? 'edited-document.png' : (docEditor.title || 'document.pdf');
                          a.click();
                          URL.revokeObjectURL(url);
                        }}
                        className="py-2.5 px-3 bg-slate-900 hover:bg-slate-800 text-white rounded-lg font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Download className="w-4 h-4" /> Download
                      </button>

                      <button
                        type="button"
                        onClick={handleWhatsAppShareCurrentDoc}
                        className="py-2.5 px-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-semibold flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        <Share2 className="w-4 h-4" /> WhatsApp Share
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="xl:col-span-7 bg-white p-6 rounded-xl border border-slate-200 flex flex-col">
                <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-200">
                  <div className="text-xs font-bold text-slate-700">
                    {docEditor.title ? `Editing: ${docEditor.title} (${docEditor.sourceType})` : 'Document & Image Preview Canvas'}
                  </div>
                  {docEditor.rawDataUrl && (
                    <button
                      type="button"
                      onClick={handleWhatsAppShareCurrentDoc}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" /> Share Directly on WhatsApp
                    </button>
                  )}
                </div>

                {!docEditor.rawDataUrl ? (
                  <div className="flex-1 min-h-[360px] rounded-xl border-2 border-dashed border-slate-200 bg-slate-50 flex flex-col items-center justify-center p-8 text-center text-xs text-slate-500">
                    <FolderOpen className="w-10 h-10 text-slate-400 mb-2" />
                    <div className="font-bold text-slate-700 text-sm">No Document Loaded Yet</div>
                    <p className="max-w-sm mt-1">
                      Select an image from your gallery, pick a PDF/file from your device, or import from Google Drive to stamp, annotate, save, and share on WhatsApp.
                    </p>
                  </div>
                ) : docEditor.fileKind === 'image' ? (
                  <div className="flex-1 bg-slate-100 rounded-xl p-4 flex items-center justify-center overflow-auto">
                    <canvas ref={docCanvasRef} className="max-w-full h-auto rounded-lg shadow-md bg-white" />
                  </div>
                ) : (
                  <div className="flex-1 space-y-3">
                    <iframe
                      src={docEditor.rawDataUrl}
                      title="PDF Preview"
                      className="w-full h-[460px] rounded-xl border border-slate-200"
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* EXECUTIVE DASHBOARD */}
        {activeTab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Total Booked Income</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{formatMoney(kpis.totalIncome, activeTenant.defaultCurrency)}</div>
                <div className="text-[11px] text-emerald-600 mt-1">Net Operating Profit: {formatMoney(kpis.netProfit, activeTenant.defaultCurrency)}</div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Pending Receivables & Pipeline</div>
                <div className="text-2xl font-bold text-amber-600 mt-1">{formatMoney(kpis.pendingRev, activeTenant.defaultCurrency)}</div>
                <div className="text-[11px] text-slate-500 mt-1">Open Quotes: {formatMoney(kpis.openQuotesVal, activeTenant.defaultCurrency)}</div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Operating Expenses</div>
                <div className="text-2xl font-bold text-slate-900 mt-1">{formatMoney(kpis.totalExpenses, activeTenant.defaultCurrency)}</div>
                <div className="text-[11px] text-slate-500 mt-1">{tenantData.catalog.length} Catalog SKUs • {kpis.lowStock} Low Stock</div>
              </div>
              <div className="bg-white p-5 rounded-xl border border-slate-200">
                <div className="text-xs font-medium text-slate-500">Live Orders & Plans</div>
                <div className="text-2xl font-bold text-indigo-600 mt-1">{kpis.activeOrders} Active Orders</div>
                <div className="text-[11px] text-rose-600 mt-1">{tenantData.plans.length} Plans • {kpis.highRisks} High Risks</div>
              </div>
            </div>

            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                <h2 className="font-semibold text-sm text-slate-900">Recent Invoices & Payment Reminders</h2>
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
                        <th className="px-5 py-3 text-right">Actions</th>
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
                          <td className="px-5 py-3 text-right space-x-3">
                            <button
                              onClick={() =>
                                shareDirectlyToWhatsApp({
                                  text: inv.status === 'Paid'
                                    ? `*PAYMENT RECEIPT — ${inv.invoiceNumber}*\nThank you ${inv.clientCompany}! Payment of *${formatMoney(inv.totalAmount, inv.currency)}* has been received by *${activeTenant.legalName}*.`
                                    : `*FRIENDLY PAYMENT REMINDER — ${inv.invoiceNumber}*\nHello ${inv.clientCompany}, your invoice of *${formatMoney(inv.totalAmount, inv.currency)}* from *${activeTenant.legalName}* is due on ${inv.dueDate}.${inv.bankName ? `\n\nPrimary Bank: ${inv.bankName} — ${inv.accountName} (${inv.accountNumber})` : ''}${inv.intlAccountNumberOrLink ? `\n${inv.intlAccountLabel}: ${inv.intlBankOrProvider} (${inv.intlAccountNumberOrLink})` : ''}`,
                                })
                              }
                              className="text-emerald-600 hover:underline font-semibold inline-flex items-center gap-1"
                            >
                              <BellRing className="w-3 h-3" /> {inv.status === 'Paid' ? 'Send Receipt' : 'Remind on WhatsApp'}
                            </button>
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

        {/* QUOTES TAB */}
        {activeTab === 'quotes' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-base">Auto Quote & Proposal Builder</h2>
                <div className="flex items-center gap-2">
                  <select
                    value={quoteForm.theme}
                    onChange={(e) => setQuoteForm({ ...quoteForm, theme: e.target.value })}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                  >
                    {Object.values(DOC_THEMES).map((th) => (
                      <option key={th.id} value={th.id}>Theme: {th.label}</option>
                    ))}
                  </select>
                  <button
                    onClick={handleGenerateAiQuoteScope}
                    disabled={aiQuoteLoading}
                    className="px-3 py-1.5 rounded-lg bg-indigo-50 text-indigo-700 text-xs font-semibold flex items-center gap-1.5 hover:bg-indigo-100"
                  >
                    <Sparkles className="w-3.5 h-3.5" /> {aiQuoteLoading ? 'Drafting...' : 'AI Draft Scope'}
                  </button>
                </div>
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
                <button
                  onClick={() =>
                    shareDirectlyToWhatsApp({
                      text: `*QUOTATION ${quoteForm.quoteNumber}* from *${activeTenant.legalName}*\nPrepared For: ${quoteForm.clientCompany || quoteForm.clientName || 'Client'}\nTotal Estimate: *${formatMoney(quoteTotals.total, quoteForm.currency)}*\nValid Until: ${quoteForm.validUntil}`,
                    })
                  }
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share on WhatsApp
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

            <div id="printable-document" className="bg-white text-slate-900 p-8 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
              <DocumentWatermark />
              <div className="relative z-10">
                <div className={`flex justify-between items-start border-b border-slate-200 pb-5 ${activeQuoteTheme.headerBg}`}>
                  <div>
                    {activeTenant.logoUrl && (
                      <img
                        src={activeTenant.logoUrl}
                        alt={activeTenant.legalName}
                        className="h-14 w-auto object-contain mb-2 bg-white rounded p-0.5"
                      />
                    )}
                    <div className={`text-lg font-black ${activeQuoteTheme.headerText}`}>{activeTenant.legalName}</div>
                    {activeTenant.rcNumber && <div className="text-xs opacity-75">{activeTenant.rcNumber}</div>}
                    <div className="text-xs opacity-75">{activeTenant.address}</div>
                    <div className="text-xs opacity-75">{activeTenant.email}</div>
                  </div>
                  <div className="text-right">
                    <div className={`text-xl font-black ${activeQuoteTheme.id === 'teal' ? 'text-teal-300' : activeQuoteTheme.accentText}`}>QUOTATION</div>
                    <div className="text-xs font-semibold mt-1">{quoteForm.quoteNumber}</div>
                    <div className="text-xs opacity-75">Valid Until: {quoteForm.validUntil}</div>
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
                    <tr className={`border-b-2 ${activeQuoteTheme.borderAccent} text-slate-700`}>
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
                    <div className={`flex justify-between font-black text-sm border-t ${activeQuoteTheme.borderAccent} pt-1.5`}>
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

        {/* INVOICES TAB (MULTIPLE PERMANENT ACCOUNTS + STATIC QR CODE) */}
        {activeTab === 'invoices' && (
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-bold text-base">Company Tax Invoice Generator</h2>
                <div className="flex items-center gap-2">
                  <select
                    value={invForm.theme}
                    onChange={(e) => setInvForm({ ...invForm, theme: e.target.value })}
                    className="border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
                  >
                    {Object.values(DOC_THEMES).map((th) => (
                      <option key={th.id} value={th.id}>Theme: {th.label}</option>
                    ))}
                  </select>
                  {Number.isFinite(activeLimits.maxInvoices) && (
                    <span className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded">
                      {tenantData.invoices.length} / {activeLimits.maxInvoices}
                    </span>
                  )}
                </div>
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

              {/* MULTIPLE PERMANENT PAYMENT ACCOUNTS SECTION */}
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-xs">
                <div className="font-bold text-slate-900">1. Primary Corporate Bank Account</div>
                <div className="grid grid-cols-3 gap-2">
                  <input
                    value={invForm.bankName}
                    onChange={(e) => setInvForm({ ...invForm, bankName: e.target.value })}
                    placeholder="Bank Name (e.g. Zenith)"
                    className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                  />
                  <input
                    value={invForm.accountName}
                    onChange={(e) => setInvForm({ ...invForm, accountName: e.target.value })}
                    placeholder="Account Name"
                    className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                  />
                  <input
                    value={invForm.accountNumber}
                    onChange={(e) => setInvForm({ ...invForm, accountNumber: e.target.value })}
                    placeholder="Account No / NUBAN"
                    className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                  />
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={invForm.showIntlAccount}
                      onChange={(e) => setInvForm({ ...invForm, showIntlAccount: e.target.checked })}
                    />
                    Include Account 2 (International / Flutterwave / Paystack Permanent Account)
                  </label>
                  {invForm.showIntlAccount && (
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        value={invForm.intlAccountLabel}
                        onChange={(e) => setInvForm({ ...invForm, intlAccountLabel: e.target.value })}
                        placeholder="Section Label (e.g. USD / International Account)"
                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                      />
                      <input
                        value={invForm.intlBankOrProvider}
                        onChange={(e) => setInvForm({ ...invForm, intlBankOrProvider: e.target.value })}
                        placeholder="Bank / Flutterwave / Paystack"
                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                      />
                      <input
                        value={invForm.intlAccountName}
                        onChange={(e) => setInvForm({ ...invForm, intlAccountName: e.target.value })}
                        placeholder="Beneficiary Account Name"
                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                      />
                      <input
                        value={invForm.intlAccountNumberOrLink}
                        onChange={(e) => setInvForm({ ...invForm, intlAccountNumberOrLink: e.target.value })}
                        placeholder="Account No / IBAN / Permanent Link"
                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                      />
                    </div>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-200 space-y-2">
                  <label className="flex items-center gap-2 font-bold text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={invForm.showExtraAccount}
                      onChange={(e) => setInvForm({ ...invForm, showExtraAccount: e.target.checked })}
                    />
                    Include Account 3 (Additional Settlement Bank Account)
                  </label>
                  {invForm.showExtraAccount && (
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        value={invForm.extraBankName}
                        onChange={(e) => setInvForm({ ...invForm, extraBankName: e.target.value })}
                        placeholder="Bank / Provider"
                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                      />
                      <input
                        value={invForm.extraAccountName}
                        onChange={(e) => setInvForm({ ...invForm, extraAccountName: e.target.value })}
                        placeholder="Account Name"
                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                      />
                      <input
                        value={invForm.extraAccountNumber}
                        onChange={(e) => setInvForm({ ...invForm, extraAccountNumber: e.target.value })}
                        placeholder="Account Number"
                        className="bg-white border border-slate-300 rounded-lg px-2.5 py-1.5"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-2">
                <button onClick={handleSaveInvoice} className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-xs font-semibold hover:bg-indigo-700">
                  Issue & Save Invoice
                </button>
                <button onClick={() => window.print()} className="px-4 py-2 bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5" /> Print / Export PDF
                </button>
                <button
                  onClick={() =>
                    shareDirectlyToWhatsApp({
                      text: `*INVOICE ${invForm.invoiceNumber}* from *${activeTenant.legalName}*\nBill To: ${invForm.clientCompany || invForm.clientName || 'Client'}\nTotal Due: *${formatMoney(invTotals.total, invForm.currency)}*\nDue Date: ${invForm.dueDate}${invForm.bankName ? `\n\nPrimary Bank: ${invForm.bankName} — ${invForm.accountName} (${invForm.accountNumber})` : ''}${invForm.showIntlAccount && invForm.intlAccountNumberOrLink ? `\n${invForm.intlAccountLabel}: ${invForm.intlBankOrProvider} — ${invForm.intlAccountNumberOrLink}` : ''}`,
                    })
                  }
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" /> Share on WhatsApp
                </button>
              </div>
            </div>

            <div id="printable-document" className="bg-white text-slate-900 p-8 rounded-xl border border-slate-200 shadow-sm relative overflow-hidden">
              <DocumentWatermark />
              <div className="relative z-10">
                <div className={`flex justify-between items-start border-b border-slate-200 pb-5 ${activeInvTheme.headerBg}`}>
                  <div>
                    {activeTenant.logoUrl && (
                      <img
                        src={activeTenant.logoUrl}
                        alt={activeTenant.legalName}
                        className="h-14 w-auto object-contain mb-2 bg-white rounded p-0.5"
                      />
                    )}
                    <div className={`text-lg font-black ${activeInvTheme.headerText}`}>{activeTenant.legalName}</div>
                    {activeTenant.rcNumber && <div className="text-xs opacity-75">{activeTenant.rcNumber} {activeTenant.tin ? `• TIN: ${activeTenant.tin}` : ''}</div>}
                    <div className="text-xs opacity-75">{activeTenant.address}</div>
                    <div className="text-xs opacity-75">{activeTenant.email}</div>
                  </div>
                  <div className="text-right">
                    <div className={`text-xl font-black ${activeInvTheme.id === 'teal' ? 'text-teal-300' : activeInvTheme.accentText}`}>INVOICE</div>
                    <div className="text-xs font-semibold mt-1">{invForm.invoiceNumber}</div>
                    <div className="text-xs opacity-75">Issued: {invForm.issueDate}</div>
                    <div className="text-xs opacity-75">Due: {invForm.dueDate}</div>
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
                    <tr className={`border-b-2 ${activeInvTheme.borderAccent} text-slate-700`}>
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

                <div className="mt-6 flex justify-between items-start gap-4">
                  <div className="text-xs text-slate-600 space-y-2 flex-1">
                    {(invForm.bankName || invForm.accountNumber) && (
                      <div className="p-2.5 rounded-lg bg-slate-50/90 border border-slate-200">
                        <div className="font-bold text-slate-900">Primary Corporate Account</div>
                        {invForm.bankName && <div>Bank: <span className="font-semibold">{invForm.bankName}</span></div>}
                        {invForm.accountName && <div>Account Name: <span className="font-semibold">{invForm.accountName}</span></div>}
                        {invForm.accountNumber && <div>Account No: <span className="font-bold text-slate-900">{invForm.accountNumber}</span></div>}
                      </div>
                    )}

                    {invForm.showIntlAccount && (invForm.intlBankOrProvider || invForm.intlAccountNumberOrLink) && (
                      <div className="p-2.5 rounded-lg bg-slate-50/90 border border-slate-200">
                        <div className="font-bold text-slate-900">{invForm.intlAccountLabel}</div>
                        {invForm.intlBankOrProvider && <div>Provider / Bank: <span className="font-semibold">{invForm.intlBankOrProvider}</span></div>}
                        {invForm.intlAccountName && <div>Account Name: <span className="font-semibold">{invForm.intlAccountName}</span></div>}
                        {invForm.intlAccountNumberOrLink && <div className="break-all">Account / Link: <span className="font-bold text-slate-900">{invForm.intlAccountNumberOrLink}</span></div>}
                      </div>
                    )}

                    {invForm.showExtraAccount && (invForm.extraBankName || invForm.extraAccountNumber) && (
                      <div className="p-2.5 rounded-lg bg-slate-50/90 border border-slate-200">
                        <div className="font-bold text-slate-900">{invForm.extraAccountLabel}</div>
                        {invForm.extraBankName && <div>Bank: <span className="font-semibold">{invForm.extraBankName}</span></div>}
                        {invForm.extraAccountName && <div>Account Name: <span className="font-semibold">{invForm.extraAccountName}</span></div>}
                        {invForm.extraAccountNumber && <div>Account No: <span className="font-bold text-slate-900">{invForm.extraAccountNumber}</span></div>}
                      </div>
                    )}

                    {activeTenant.paymentQrUrl && (
                      <div className="inline-flex items-center gap-2.5 p-2 rounded-lg border border-slate-200 bg-white">
                        <img src={activeTenant.paymentQrUrl} alt="Scan to Pay QR" className="w-16 h-16 object-contain" />
                        <div className="text-[11px]">
                          <div className="font-bold text-slate-900">Scan to Pay</div>
                          <div className="text-slate-500">Official Payment QR</div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="w-56 space-y-1.5 text-xs shrink-0">
                    <div className="flex justify-between"><span>Subtotal:</span><span>{formatMoney(invTotals.subtotal, invForm.currency)}</span></div>
                    {Number(invForm.discount) > 0 && (
                      <div className="flex justify-between text-emerald-700"><span>Discount:</span><span>-{formatMoney(invForm.discount, invForm.currency)}</span></div>
                    )}
                    <div className="flex justify-between"><span>VAT ({invForm.vatRate}%):</span><span>{formatMoney(invTotals.vatAmount, invForm.currency)}</span></div>
                    <div className={`flex justify-between font-black text-sm border-t ${activeInvTheme.borderAccent} pt-1.5`}>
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

        {/* AI BUSINESS PLAN STUDIO */}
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
                  <label className="font-medium text-slate-600 block mb-1 flex items-center gap-1">
                    <Palette className="w-3.5 h-3.5 text-indigo-600" /> Presentation Theme
                  </label>
                  <select
                    value={planIntake.theme}
                    onChange={(e) => {
                      setPlanIntake({ ...planIntake, theme: e.target.value });
                      if (activePlan) setActivePlan({ ...activePlan, theme: e.target.value });
                    }}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 font-semibold"
                  >
                    {Object.values(DOC_THEMES).map((th) => (
                      <option key={th.id} value={th.id}>{th.label}</option>
                    ))}
                  </select>
                </div>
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
                  Choose a presentation theme and enter client business details on the left to generate a 6-section strategic business plan with a 3-Year P&L projection table.
                </div>
              ) : (
                <div id="printable-document" className="bg-white text-slate-900 p-8 rounded-xl border border-slate-200 space-y-6 relative overflow-hidden">
                  <DocumentWatermark />
                  <div className="relative z-10 space-y-6">
                    <div className={`flex items-center justify-between border-b border-slate-200 pb-4 ${activePlanTheme.headerBg}`}>
                      <div>
                        {activeTenant.logoUrl && (
                          <img
                            src={activeTenant.logoUrl}
                            alt={activeTenant.legalName}
                            className="h-12 w-auto object-contain mb-2 bg-white rounded p-0.5"
                          />
                        )}
                        <div className={`text-[11px] font-bold uppercase ${activePlanTheme.id === 'teal' ? 'text-teal-300' : activePlanTheme.accentText}`}>
                          Prepared by {activeTenant.legalName}
                        </div>
                        <h2 className={`text-2xl font-black mt-0.5 ${activePlanTheme.headerText}`}>{activePlan.businessName}</h2>
                        <div className="text-xs opacity-75">{activePlan.industry} • {activePlan.location}</div>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => setPlanViewMode(planViewMode === 'edit' ? 'preview' : 'edit')} className="px-3 py-1.5 bg-white text-slate-900 border border-slate-300 rounded-lg text-xs font-semibold">
                          {planViewMode === 'edit' ? 'Document View' : 'Edit Sections'}
                        </button>
                        <button onClick={() => window.print()} className="px-3 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-semibold flex items-center gap-1">
                          <Printer className="w-3.5 h-3.5" /> PDF
                        </button>
                        <button
                          onClick={() =>
                            shareDirectlyToWhatsApp({
                              text: `*BUSINESS PLAN: ${activePlan.businessName}* (${activePlan.industry})\nPrepared by ${activeTenant.legalName}\n\n${activePlan.sections.executiveSummary}`,
                            })
                          }
                          className="px-3 py-1.5 bg-emerald-600 text-white rounded-lg text-xs font-semibold flex items-center gap-1"
                        >
                          <Share2 className="w-3.5 h-3.5" /> WhatsApp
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
                        <h3 className={`font-bold text-sm ${activePlanTheme.accentText}`}>{title}</h3>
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
                      <h3 className={`font-bold text-sm mb-2 ${activePlanTheme.accentText}`}>7. 3-Year Profit & Loss Projection ({activePlan.currency})</h3>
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

        {/* ERP TAB */}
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
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-base">ERP Operating Expense Ledger</h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('bookkeeping')}
                  className="text-xs font-semibold text-emerald-600 hover:underline flex items-center gap-1"
                >
                  <ScanLine className="w-3.5 h-3.5" /> Scan Receipt Instead →
                </button>
              </div>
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

        {/* ERM TAB */}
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

        {/* CLIENTS TAB */}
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
              <input placeholder="Phone / WhatsApp" value={newClient.phone} onChange={(e) => setNewClient({ ...newClient, phone: e.target.value })} className="w-full border border-slate-300 rounded-lg px-3 py-2" />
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

        {/* DEVELOPERS TAB */}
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
              {(tenantData.apiKeys || []).map((k) => (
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
              ))}
            </div>
          </div>
        )}

        {/* SUPER ADMIN TENANTS TAB */}
        {activeTab === 'tenants' && isSuperAdmin && (
          <div className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-bold text-base">White-Label SaaS Client Workspaces & Subscription Tiers</h2>
                <p className="text-xs text-slate-500">Manage client subscription tiers (Free Trial, Starter $20/mo, Growth $45/mo, Enterprise $85/mo).</p>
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

        {/* COMPANY & BRAND SETUP */}
        {activeTab === 'settings' && (
          <div className="max-w-3xl bg-white p-6 rounded-xl border border-slate-200 space-y-5 text-xs">
            <h2 className="font-bold text-base">Company Identity, Permanent Settlement Accounts, QR, Logo & Stamp</h2>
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
            </div>

            {/* 3 PERMANENT ACCOUNTS SETUP */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <div className="font-bold text-slate-900">Permanent Invoice Settlement Accounts (Local + International)</div>
              <div className="grid grid-cols-3 gap-2.5">
                <input
                  value={activeTenant.bankName}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, bankName: e.target.value } : t)))}
                  placeholder="Account 1: Primary Bank Name"
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  value={activeTenant.accountName}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, accountName: e.target.value } : t)))}
                  placeholder="Account 1: Account Name"
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  value={activeTenant.accountNumber}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, accountNumber: e.target.value } : t)))}
                  placeholder="Account 1: Account Number"
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-2 border-t border-slate-200">
                <input
                  value={activeTenant.intlAccountLabel || ''}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, intlAccountLabel: e.target.value } : t)))}
                  placeholder="Account 2 Title (e.g. International / Flutterwave / Paystack)"
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  value={activeTenant.intlBankOrProvider || ''}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, intlBankOrProvider: e.target.value } : t)))}
                  placeholder="Provider / Bank (e.g. Flutterwave USD / Paystack)"
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  value={activeTenant.intlAccountName || ''}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, intlAccountName: e.target.value } : t)))}
                  placeholder="Account 2: Beneficiary Name"
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  value={activeTenant.intlAccountNumberOrLink || ''}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, intlAccountNumberOrLink: e.target.value } : t)))}
                  placeholder="Account 2: Virtual Account No / Permanent Link"
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-3 gap-2.5 pt-2 border-t border-slate-200">
                <input
                  value={activeTenant.extraBankName || ''}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, extraBankName: e.target.value } : t)))}
                  placeholder="Account 3: Extra Bank (Optional)"
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  value={activeTenant.extraAccountName || ''}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, extraAccountName: e.target.value } : t)))}
                  placeholder="Account 3: Account Name"
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  value={activeTenant.extraAccountNumber || ''}
                  onChange={(e) => setTenants((ts) => ts.map((t) => (t.id === activeTenant.id ? { ...t, extraAccountNumber: e.target.value } : t)))}
                  placeholder="Account 3: Account Number"
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 space-y-2">
                <label className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-indigo-600" /> Company Logo
                </label>
                {activeTenant.logoUrl && <img src={activeTenant.logoUrl} alt="Logo" className="h-12 w-auto object-contain bg-white p-1 rounded border" />}
                <input type="file" accept="image/*" onChange={(e) => handleBrandImageUpload('logoUrl', e.target.files?.[0])} className="w-full text-[11px]" />
              </div>

              <div className="p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 space-y-2">
                <label className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-indigo-600" /> Official Stamp
                </label>
                {activeTenant.stampUrl && <img src={activeTenant.stampUrl} alt="Stamp" className="h-12 w-auto object-contain bg-white p-1 rounded border" />}
                <input type="file" accept="image/*" onChange={(e) => handleBrandImageUpload('stampUrl', e.target.files?.[0])} className="w-full text-[11px]" />
              </div>

              <div className="p-3 rounded-xl border border-dashed border-slate-300 bg-slate-50 space-y-2">
                <label className="font-semibold text-slate-700 flex items-center gap-1.5">
                  <QrCode className="w-3.5 h-3.5 text-indigo-600" /> Static Payment QR
                </label>
                {activeTenant.paymentQrUrl && <img src={activeTenant.paymentQrUrl} alt="Payment QR" className="h-12 w-auto object-contain bg-white p-1 rounded border" />}
                <input type="file" accept="image/*" onChange={(e) => handleBrandImageUpload('paymentQrUrl', e.target.files?.[0])} className="w-full text-[11px]" />
              </div>
            </div>

            {/* HQ SAAS SUBSCRIPTION PAYMENT KEYS (ONLY VISIBLE TO SUPER ADMIN) */}
            {isSuperAdmin && (
              <div className="p-4 rounded-xl bg-indigo-50/70 border border-indigo-200 space-y-2.5">
                <div className="font-bold text-indigo-950 flex items-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-indigo-600" /> HQ SaaS Subscription Billing Keys (Paystack & Flutterwave)
                </div>
                <p className="text-[11px] text-indigo-800">
                  Add your Paystack & Flutterwave Public Keys (or permanent subscription links) here so client workspaces can pay you using today's live USD → NGN rate ($1 = ₦{liveUsdToNgn.toLocaleString('en-US')}).
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    placeholder="Paystack Public Key (pk_live_...)"
                    value={hqPaymentCfg.paystackPublicKey}
                    onChange={(e) => setHqPaymentCfg({ ...hqPaymentCfg, paystackPublicKey: e.target.value })}
                    className="bg-white border border-indigo-200 rounded-lg px-3 py-2"
                  />
                  <input
                    placeholder="Flutterwave Public Key (FLWPUBK-live-...)"
                    value={hqPaymentCfg.flutterwavePublicKey}
                    onChange={(e) => setHqPaymentCfg({ ...hqPaymentCfg, flutterwavePublicKey: e.target.value })}
                    className="bg-white border border-indigo-200 rounded-lg px-3 py-2"
                  />
                  <input
                    placeholder="Optional Permanent Paystack Subscription Link"
                    value={hqPaymentCfg.paystackStarterLink}
                    onChange={(e) => setHqPaymentCfg({ ...hqPaymentCfg, paystackStarterLink: e.target.value })}
                    className="bg-white border border-indigo-200 rounded-lg px-3 py-2"
                  />
                  <input
                    placeholder="Optional Permanent Flutterwave Subscription Link"
                    value={hqPaymentCfg.flutterwaveLink}
                    onChange={(e) => setHqPaymentCfg({ ...hqPaymentCfg, flutterwaveLink: e.target.value })}
                    className="bg-white border border-indigo-200 rounded-lg px-3 py-2"
                  />
                </div>
              </div>
            )}

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="font-bold text-slate-800">AI Receipt Scanner & Google Drive Keys (Optional)</div>
              <input
                placeholder="Gemini Vision API Key (AIza...) — enables automatic OCR receipt reading"
                value={aiVisionKey}
                onChange={(e) => setAiVisionKey(e.target.value)}
                className="w-full bg-white border border-slate-300 rounded-lg px-3 py-2"
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  placeholder="Google Drive API Key (AIza...)"
                  value={driveConfig.apiKey}
                  onChange={(e) => setDriveConfig({ ...driveConfig, apiKey: e.target.value })}
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
                <input
                  placeholder="Google OAuth Client ID (...apps.googleusercontent.com)"
                  value={driveConfig.clientId}
                  onChange={(e) => setDriveConfig({ ...driveConfig, clientId: e.target.value })}
                  className="bg-white border border-slate-300 rounded-lg px-3 py-2"
                />
              </div>
            </div>

            <button
              onClick={async () => {
                localStorage.setItem('zbs_gemini_api_key', aiVisionKey);
                localStorage.setItem('zbs_google_drive_cfg', JSON.stringify(driveConfig));
                if (isSuperAdmin) localStorage.setItem('zbs_hq_payment_cfg', JSON.stringify(hqPaymentCfg));
                await persistTenantProfile(activeTenant);
                showToast('Company settings, settlement accounts, QR & payment keys saved');
              }}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg font-semibold"
            >
              Save Company Settings
            </button>
          </div>
        )}
      </main>

      {/* SUBSCRIPTION UPGRADE MODAL (LIVE FX + MONTHLY + ANNUAL 20% DISCOUNT) */}
      {upgradeModal.open && (
        <div className="fixed inset-0 bg-slate-950/75 flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white text-slate-900 rounded-2xl max-w-4xl w-full p-6 space-y-5 text-xs shadow-2xl">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[11px]">
                    <Crown className="w-3.5 h-3.5" /> Upgrade ZenBiz Studio Workspace
                  </span>
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold text-[11px]">
                    Live Rate: $1 = ₦{liveUsdToNgn.toLocaleString('en-US')} ({fxUpdatedAt})
                  </span>
                </div>
                <h3 className="text-lg font-black text-slate-900">Unlock Full AI Bookkeeping, Invoicing & ERP Suite</h3>
                {upgradeModal.reason && <p className="text-slate-600 mt-1">{upgradeModal.reason}</p>}
              </div>

              <div className="flex items-center bg-slate-100 p-1 rounded-xl font-bold">
                <button
                  type="button"
                  onClick={() => setUpgradeModal((p) => ({ ...p, billingCycle: 'Monthly' }))}
                  className={`px-3 py-1.5 rounded-lg transition ${upgradeModal.billingCycle === 'Monthly' ? 'bg-white shadow text-slate-900' : 'text-slate-500'}`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setUpgradeModal((p) => ({ ...p, billingCycle: 'Annual' }))}
                  className={`px-3 py-1.5 rounded-lg transition flex items-center gap-1 ${upgradeModal.billingCycle === 'Annual' ? 'bg-indigo-600 text-white shadow' : 'text-slate-600'}`}
                >
                  Annual <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[10px]">Save 20%</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {['Starter', 'Growth', 'Enterprise'].map((tierName) => {
                const spec = PLAN_LIMITS[tierName];
                const selected = upgradeModal.selectedTier === tierName;
                const priceUsd = upgradeModal.billingCycle === 'Annual' ? spec.annualUsd : spec.monthlyUsd;
                const perMonthEquivalent = upgradeModal.billingCycle === 'Annual' ? Math.round(spec.annualUsd / 12) : spec.monthlyUsd;
                const ngnEq = Math.round(priceUsd * liveUsdToNgn);
                return (
                  <div
                    key={tierName}
                    onClick={() => setUpgradeModal((p) => ({ ...p, selectedTier: tierName }))}
                    className={`cursor-pointer p-5 rounded-xl border-2 transition flex flex-col justify-between space-y-4 ${
                      selected ? 'border-indigo-600 bg-indigo-50/40 shadow-md' : 'border-slate-200 hover:border-indigo-300'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-black text-base text-slate-900">{tierName}</span>
                        {tierName === 'Growth' && (
                          <span className="px-2 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">Most Popular</span>
                        )}
                      </div>
                      <p className="text-slate-500 text-[11px]">{spec.tagline}</p>
                      <div className="pt-1">
                        <span className="text-2xl font-black text-slate-900">${perMonthEquivalent}</span>
                        <span className="text-slate-500">/month</span>
                        {upgradeModal.billingCycle === 'Annual' && (
                          <div className="text-[11px] font-semibold text-emerald-700">
                            Billed ${priceUsd}/year (Save ${(spec.monthlyUsd * 12) - spec.annualUsd}/yr)
                          </div>
                        )}
                        <div className="text-[11px] text-slate-500 font-medium mt-0.5">
                          ≈ ₦{ngnEq.toLocaleString('en-US')} NGN (Today's Rate)
                        </div>
                      </div>

                      <ul className="space-y-1.5 pt-3 border-t border-slate-200 text-[11px] text-slate-700">
                        {spec.features.map((feat, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className={`py-2 text-center rounded-lg font-bold ${selected ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'}`}>
                      {selected ? `Selected: ${tierName}` : `Choose ${tierName}`}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-700">Pay via:</span>
                {['Paystack', 'Flutterwave'].map((gw) => (
                  <button
                    key={gw}
                    type="button"
                    onClick={() => setUpgradeModal((p) => ({ ...p, gateway: gw }))}
                    className={`px-3 py-1.5 rounded-lg border font-bold ${
                      upgradeModal.gateway === gw ? 'bg-slate-900 text-white border-slate-900' : 'bg-white border-slate-300 text-slate-700'
                    }`}
                  >
                    {gw}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUpgradeModal((p) => ({ ...p, open: false }))}
                  className="px-4 py-2 rounded-lg border border-slate-300 font-semibold text-slate-600"
                >
                  Maybe Later
                </button>
                <button
                  type="button"
                  onClick={handleLaunchSubscriptionCheckout}
                  className="px-5 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-2 shadow"
                >
                  <CreditCard className="w-4 h-4" /> Pay & Activate {upgradeModal.selectedTier} ({upgradeModal.billingCycle})
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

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
              <option value="Free Trial">Free Trial (5 Invoices, 5 AI Scans)</option>
              <option value="Starter">Starter Plan ($20/mo or $192/yr)</option>
              <option value="Growth">Growth Plan ($45/mo or $432/yr)</option>
              <option value="Enterprise">Enterprise Plan ($85/mo or $816/yr)</option>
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
