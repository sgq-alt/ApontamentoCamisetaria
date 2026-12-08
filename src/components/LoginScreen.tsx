import { useState } from 'react';
import { BarChart3, CheckCircle2, FileSpreadsheet, ShieldCheck, Smartphone } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../firebase';

export function LoginScreen() {
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  async function handleGoogleLogin() {
    setLoading(true);
    setErrorMsg('');
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Falha ao conectar com a conta Google.';
      if (message.includes('popup-closed-by-user')) {
        setErrorMsg('Login cancelado. Clique no botão abaixo para tentar novamente.');
      } else {
        setErrorMsg('Não foi possível entrar agora. Verifique o bloqueador de pop-ups e tente novamente.');
      }
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col justify-between p-4 sm:p-8">
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between py-2">
        <span className="font-display text-xl font-bold tracking-tight text-slate-900 whitespace-nowrap">
          QualiControl
        </span>
        <span className="text-xs text-slate-500">Controle de Qualidade Industrial</span>
      </header>

      <main className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center my-8">
        <div className="lg:col-span-7 space-y-6">
          <p className="text-sm font-medium text-blue-700">
            Inspeção em tempo real no celular e no computador
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-slate-900 tracking-tight leading-tight text-balance">
            Aponte defeitos em segundos e decida com clareza
          </h1>
          <p className="text-base text-slate-600 leading-relaxed max-w-xl">
            Sistema simples para operadores no chão de fábrica e completo para a gestão: cadastre sua lista de defeitos, acompanhe análises por data, fornecedor e produto e exporte relatórios em PDF ou Excel.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Feito para o celular</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Botões grandes e registro em 3 toques direto na linha de produção.
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Insights ao vivo</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Pareto de defeitos, alertas por fornecedor e evolução diária automática.
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">Listas editáveis</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Crie e altere defeitos, fornecedores e produtos finais a qualquer hora.
                </p>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center shrink-0">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-sm font-semibold text-slate-900">PDF e Excel prontos</h2>
                <p className="text-xs text-slate-600 mt-0.5">
                  Exporte apresentações gerenciais completas com um único clique.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-6">
            <div className="space-y-2">
              <div className="w-11 h-11 rounded-xl bg-blue-700 text-white flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <h2 className="font-display text-xl font-bold text-slate-900">
                Entrar no painel de qualidade
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Use sua conta Google para sincronizar os apontamentos em tempo real entre celular e desktop. Contas do mesmo domínio corporativo compartilham a mesma base automaticamente.
              </p>
            </div>

            {errorMsg && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm rounded-xl p-3">
                {errorMsg}
              </div>
            )}

            <button
              type="button"
              disabled={loading}
              onClick={handleGoogleLogin}
              className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-3 transition-colors cursor-pointer"
            >
              <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#EA4335"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.8-5.5 3.8-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.6-2.5C16.8 3.3 14.6 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12s4.3 9.6 9.6 9.6c5.5 0 9.2-3.9 9.2-9.4 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
              {loading ? 'Conectando...' : 'Entrar com Google'}
            </button>

            <p className="text-xs text-slate-500 text-center">
              Seus registros ficam salvos com segurança na nuvem e disponíveis em qualquer aparelho.
            </p>
          </div>
        </div>
      </main>

      <footer className="max-w-5xl w-full mx-auto text-xs text-slate-400 py-2">
        QualiControl · Gestão de Qualidade e Controle de Defeitos
      </footer>
    </div>
  );
}
