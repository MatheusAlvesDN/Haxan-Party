import { ArrowLeft, Globe, Play, Search, ShieldCheck, Trophy } from 'lucide-react';

interface Props {
  onBack: () => void;
  onStart: () => void;
}

export default function SetupScreenPlayedWith({ onBack, onStart }: Props) {
  return (
    <div className="flex-1 flex flex-col bg-[#F5F7FB] text-slate-900 overflow-y-auto">
      <header className="flex items-center justify-between px-4 py-3 bg-white border-b border-slate-200 sticky top-0 z-10">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-slate-600 hover:text-slate-900 font-semibold text-sm px-3 py-1.5 rounded-xl hover:bg-slate-100 transition"
        >
          <ArrowLeft size={18} />
          Voltar
        </button>
        <h1 className="font-bold text-base text-slate-900">Joguei Com</h1>
        <div className="w-16" />
      </header>

      <main className="flex-1 max-w-xl w-full mx-auto p-4 sm:p-6 flex flex-col justify-between gap-6">
        <div className="space-y-4">
          <div className="bg-gradient-to-br from-emerald-600 to-teal-700 text-white rounded-3xl p-6 shadow-lg">
            <div className="inline-flex items-center gap-2 bg-white/15 px-3 py-1 rounded-full text-xs font-bold mb-3">
              <Globe size={14} />
              100% em tempo real via Wikidata
            </div>
            <h2 className="text-2xl font-extrabold mb-2">Quem é o futebolista?</h2>
            <p className="text-emerald-50 text-sm leading-relaxed">
              O host da sala busca qualquer jogador de futebol no Wikidata, monta até 4 pistas no formato{' '}
              <strong>&ldquo;Joguei com X, mas não joguei com Y&rdquo;</strong> e libera uma por vez.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-3 shadow-sm">
            <h3 className="font-bold text-slate-800 text-sm uppercase tracking-wide">Regras da Partida</h3>
            <div className="flex items-start gap-3 text-sm text-slate-600">
              <Search size={18} className="text-emerald-600 shrink-0 mt-0.5" />
              <p>
                <strong>Clubes apenas:</strong> a API filtra seleções nacionais e valida quem atuou junto e quem nunca dividiu vestiário.
              </p>
            </div>
            <div className="flex items-start gap-3 text-sm text-slate-600">
              <Trophy size={18} className="text-amber-500 shrink-0 mt-0.5" />
              <p>
                <strong>Pontuação decrescente:</strong> acertar na 1ª pista vale <strong>4 pts</strong>, na 2ª vale <strong>3 pts</strong>, na 3ª vale <strong>2 pts</strong> e na 4ª vale <strong>1 pt</strong>.
              </p>
            </div>
            <div className="flex items-start gap-3 text-sm text-slate-600">
              <ShieldCheck size={18} className="text-indigo-600 shrink-0 mt-0.5" />
              <p>
                <strong>Palpites por texto:</strong> cada jogador envia 1 palpite por pista direto na sala e o sistema valida automaticamente.
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={onStart}
          className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.99] text-white font-bold text-base shadow-lg shadow-emerald-600/25 flex items-center justify-center gap-2 transition"
        >
          <Play size={20} />
          Começar Partida
        </button>
      </main>
    </div>
  );
}
