import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import {
  BarChart3,
  ClipboardList,
  FileSpreadsheet,
  FileText,
  FolderCog,
  LogOut,
  PlusCircle,
} from 'lucide-react';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { CatalogManager } from './components/CatalogManager';
import { DefectLogger } from './components/DefectLogger';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FilterBar } from './components/FilterBar';
import { HistoryTable } from './components/HistoryTable';
import { LoginScreen } from './components/LoginScreen';
import { auth } from './firebase';
import { computeQualityAnalytics } from './services/analytics';
import { exportToExcel, exportToPDF } from './services/exportReports';
import {
  getAccessScope,
  subscribeDefectLogs,
  subscribeDefectTypes,
  subscribeProducts,
  subscribeSuppliers,
  syncVickytexDefects,
  upsertUserProfile,
} from './services/qualityService';
import type {
  AnalyticsFilter,
  DefectLog,
  DefectType,
  Product,
  Supplier,
} from './types/quality';

type NavView = 'dashboard' | 'register' | 'history' | 'catalogs';

function QualityAppShell({ user }: { user: User }) {
  const [view, setView] = useState<NavView>(() =>
    typeof window !== 'undefined' && window.innerWidth < 768 ? 'register' : 'dashboard'
  );

  const [defectTypes, setDefectTypes] = useState<DefectType[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [logs, setLogs] = useState<DefectLog[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const [filter, setFilter] = useState<AnalyticsFilter>({
    datePreset: '30d',
    startDate: '',
    endDate: '',
    supplierId: 'all',
    defectTypeId: 'all',
    productId: 'all',
    severity: 'all',
    disposition: 'all',
    size: 'all',
    searchQuery: '',
  });

  if (asyncError) {
    throw asyncError;
  }

  const didSyncCatalogRef = useRef(false);

  useEffect(() => {
    void upsertUserProfile(user).catch((err) => setAsyncError(err));

    let loadedFlags = { d: false, s: false, p: false, l: false };
    const markLoaded = (k: keyof typeof loadedFlags) => {
      loadedFlags = { ...loadedFlags, [k]: true };
      if (loadedFlags.d && loadedFlags.s && loadedFlags.p && loadedFlags.l) {
        setLoadingData(false);
      }
    };

    const scope = getAccessScope(user);
    const syncStorageKey = `qc_vickytex_defects_synced_v1_${scope.orgDomain || scope.ownerId}`;

    const unsubD = subscribeDefectTypes(
      user,
      (items) => {
        setDefectTypes(items);
        markLoaded('d');
        if (!didSyncCatalogRef.current) {
          didSyncCatalogRef.current = true;
          const alreadySynced =
            typeof window !== 'undefined' && window.localStorage.getItem(syncStorageKey) === '1';
          if (!alreadySynced) {
            if (typeof window !== 'undefined') {
              window.localStorage.setItem(syncStorageKey, '1');
            }
            void syncVickytexDefects(user, items).catch((err) => setAsyncError(err));
          }
        }
      },
      (err) => setAsyncError(err)
    );
    const unsubS = subscribeSuppliers(
      user,
      (items) => {
        setSuppliers(items);
        markLoaded('s');
      },
      (err) => setAsyncError(err)
    );
    const unsubP = subscribeProducts(
      user,
      (items) => {
        setProducts(items);
        markLoaded('p');
      },
      (err) => setAsyncError(err)
    );
    const unsubL = subscribeDefectLogs(
      user,
      (items) => {
        setLogs(items);
        markLoaded('l');
      },
      (err) => setAsyncError(err)
    );

    return () => {
      unsubD();
      unsubS();
      unsubP();
      unsubL();
    };
  }, [user]);

  const analytics = useMemo(() => computeQualityAnalytics(logs, filter), [logs, filter]);
  const isAdminUser = user.email?.toLowerCase() === 'sgq@vickytex.com.br';

  const exportCtx = useMemo(
    () => ({
      analytics,
      filter,
      supplierName:
        filter.supplierId !== 'all'
          ? suppliers.find((s) => s.id === filter.supplierId)?.name
          : undefined,
      defectName:
        filter.defectTypeId !== 'all'
          ? defectTypes.find((d) => d.id === filter.defectTypeId)?.name
          : undefined,
      productName:
        filter.productId !== 'all'
          ? products.find((p) => p.id === filter.productId)?.name
          : undefined,
    }),
    [analytics, filter, suppliers, defectTypes, products]
  );

  const navItems: Array<{ id: NavView; label: string; mobileLabel: string; icon: typeof BarChart3 }> = [
    { id: 'register', label: 'Registrar Defeito', mobileLabel: 'Registrar', icon: PlusCircle },
    { id: 'dashboard', label: 'Painel & Análises', mobileLabel: 'Painel', icon: BarChart3 },
    { id: 'history', label: 'Histórico', mobileLabel: 'Histórico', icon: ClipboardList },
    { id: 'catalogs', label: 'Cadastros', mobileLabel: 'Listas', icon: FolderCog },
  ];

  const userDisplay = user.displayName || user.email?.split('@')[0] || 'Equipe Qualidade';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-white border-r border-slate-200 z-30">
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
            QualiControl
          </span>
        </div>

        <nav aria-label="Navegação principal" className="flex-1 p-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer min-h-[44px] ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200 space-y-3">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-slate-900 truncate">{userDisplay}</div>
            <div className="text-xs text-slate-500 truncate">{user.email}</div>
          </div>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 min-h-[40px] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair da conta
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Mobile Non-Fixed Top Bar (keeps fixed sticky chrome < 15% of mobile viewport) */}
        <header className="lg:hidden bg-white border-b border-slate-200 px-4 h-14 flex items-center justify-between gap-4">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            QualiControl
          </span>
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 truncate max-w-[140px]">{userDisplay}</span>
            <button
              type="button"
              aria-label="Sair da conta"
              onClick={() => signOut(auth)}
              className="p-2 rounded-lg text-slate-600 hover:bg-slate-100 min-h-[44px] min-w-[44px] flex items-center justify-center"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Desktop Top Breadcrumb Bar */}
        <header className="hidden lg:flex h-16 bg-white border-b border-slate-200 px-8 items-center justify-between gap-8 sticky top-0 z-20">
          <div className="text-sm text-slate-500 whitespace-nowrap">
            Controle de Qualidade <span className="mx-2">/</span>
            <span className="font-semibold text-slate-900">
              {navItems.find((n) => n.id === view)?.label}
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setView('register')}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
            >
              Novo Apontamento
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 pb-24 lg:pb-10">
          {loadingData ? (
            <div className="max-w-7xl mx-auto space-y-6">
              <div className="h-8 w-64 bg-slate-200 rounded-lg animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-28 bg-white border border-slate-200 rounded-2xl animate-pulse"
                  />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-2xl animate-pulse" />
            </div>
          ) : view === 'dashboard' ? (
            <AnalyticsDashboard
              analytics={analytics}
              filter={filter}
              onFilterChange={setFilter}
              suppliers={suppliers}
              defectTypes={defectTypes}
              products={products}
              onExportPDF={() => exportToPDF(exportCtx)}
              onExportExcel={() => exportToExcel(exportCtx)}
              onGoToLogger={() => setView('register')}
            />
          ) : view === 'register' ? (
            <DefectLogger
              user={user}
              defectTypes={defectTypes}
              suppliers={suppliers}
              products={products}
              recentLogs={logs}
              onGoToCatalogs={() => setView('catalogs')}
            />
          ) : view === 'history' ? (
            <div className="max-w-7xl mx-auto space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <h1 className="font-display text-2xl font-bold text-slate-900">
                    Histórico e Tratativas
                  </h1>
                  <p className="text-sm text-slate-600 mt-0.5">
                    Consulte, atualize o status ou exporte os apontamentos filtrados.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => exportToPDF(exportCtx)}
                    disabled={analytics.totalOccurrences === 0}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-sm font-medium min-h-[44px] whitespace-nowrap cursor-pointer"
                  >
                    <FileText className="w-4 h-4 text-red-600" />
                    Exportar PDF
                  </button>
                  <button
                    type="button"
                    onClick={() => exportToExcel(exportCtx)}
                    disabled={analytics.totalOccurrences === 0}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-800 text-sm font-medium min-h-[44px] whitespace-nowrap cursor-pointer"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                    Exportar Excel
                  </button>
                </div>
              </div>

              <FilterBar
                filter={filter}
                onChange={setFilter}
                suppliers={suppliers}
                defectTypes={defectTypes}
                products={products}
              />

              <HistoryTable
                logs={analytics.filteredLogs}
                isAdminUser={isAdminUser}
                onGoToLogger={() => setView('register')}
              />
            </div>
          ) : (
            <CatalogManager
              user={user}
              defectTypes={defectTypes}
              suppliers={suppliers}
              products={products}
            />
          )}
        </main>
      </div>

      {/* Mobile Fixed Bottom Tab Bar (64px height, single fixed surface < 15% viewport height) */}
      <nav
        aria-label="Navegação mobile"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = view === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`h-full flex flex-col items-center justify-center gap-1 cursor-pointer ${
                active ? 'text-blue-700' : 'text-slate-500'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium whitespace-nowrap">
                {item.mobileLabel}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
    });
    return () => unsub();
  }, []);

  return (
    <ErrorBoundary>
      {!authReady ? (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="text-sm font-medium text-slate-600">Carregando QualiControl...</div>
        </div>
      ) : !user ? (
        <LoginScreen />
      ) : (
        <QualityAppShell user={user} />
      )}
    </ErrorBoundary>
  );
}
