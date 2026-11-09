// Telefone Sem Fio (cadeia de traduções) — toda a lógica roda no servidor.
// Portado de ito-web/src/translator/TranslatorScreen.tsx.
import { cryptoRng, shuffle, type Rng } from '../games/engine';

export interface Language {
  code: string;
  name: string;
  flag: string;
  locale: string;
}

export const LANGUAGES: Language[] = [
  { code: 'en', name: 'Inglês', flag: '🇺🇸', locale: 'en-US' },
  { code: 'de', name: 'Alemão', flag: '🇩🇪', locale: 'de-DE' },
  { code: 'es', name: 'Espanhol', flag: '🇪🇸', locale: 'es-ES' },
  { code: 'fr', name: 'Francês', flag: '🇫🇷', locale: 'fr-FR' },
  { code: 'it', name: 'Italiano', flag: '🇮🇹', locale: 'it-IT' },
  { code: 'ja', name: 'Japonês', flag: '🇯🇵', locale: 'ja-JP' },
  { code: 'zh-CN', name: 'Chinês (Simplificado)', flag: '🇨🇳', locale: 'zh-CN' },
  { code: 'zh-TW', name: 'Chinês (Tradicional)', flag: '🇭🇰', locale: 'zh-TW' },
  { code: 'ru', name: 'Russo', flag: '🇷🇺', locale: 'ru-RU' },
  { code: 'ko', name: 'Coreano', flag: '🇰🇷', locale: 'ko-KR' },
  { code: 'ar', name: 'Árabe', flag: '🇸🇦', locale: 'ar-SA' },
  { code: 'hi', name: 'Hindi', flag: '🇮🇳', locale: 'hi-IN' },
  { code: 'tr', name: 'Turco', flag: '🇹🇷', locale: 'tr-TR' },
  { code: 'nl', name: 'Holandês', flag: '🇳🇱', locale: 'nl-NL' },
  { code: 'pl', name: 'Polonês', flag: '🇵🇱', locale: 'pl-PL' },
  { code: 'sv', name: 'Sueco', flag: '🇸🇪', locale: 'sv-SE' },
  { code: 'da', name: 'Dinamarquês', flag: '🇩🇰', locale: 'da-DK' },
  { code: 'no', name: 'Norueguês', flag: '🇳🇴', locale: 'nb-NO' },
  { code: 'fi', name: 'Finlandês', flag: '🇫🇮', locale: 'fi-FI' },
  { code: 'el', name: 'Grego', flag: '🇬🇷', locale: 'el-GR' },
  { code: 'cs', name: 'Tcheco', flag: '🇨🇿', locale: 'cs-CZ' },
  { code: 'ro', name: 'Romeno', flag: '🇷🇴', locale: 'ro-RO' },
  { code: 'hu', name: 'Húngaro', flag: '🇭🇺', locale: 'hu-HU' },
  { code: 'vi', name: 'Vietnamita', flag: '🇻🇳', locale: 'vi-VN' },
  { code: 'id', name: 'Indonésio', flag: '🇮🇩', locale: 'id-ID' },
  { code: 'th', name: 'Tailandês', flag: '🇹🇭', locale: 'th-TH' },
  { code: 'he', name: 'Hebraico', flag: '🇮🇱', locale: 'he-IL' },
  { code: 'uk', name: 'Ucraniano', flag: '🇺🇦', locale: 'uk-UA' },
  { code: 'bn', name: 'Bengali', flag: '🇧🇩', locale: 'bn-IN' },
  { code: 'ms', name: 'Malaio', flag: '🇲🇾', locale: 'ms-MY' },
  { code: 'fa', name: 'Persa', flag: '🇮🇷', locale: 'fa-IR' },
  { code: 'tl', name: 'Tagalog', flag: '🇵🇭', locale: 'tl-PH' },
  { code: 'ga', name: 'Irlandês', flag: '🇮🇪', locale: 'ga-IE' },
  { code: 'la', name: 'Latim', flag: '🏛️', locale: 'la' },
  { code: 'sw', name: 'Suaíli', flag: '🇰🇪', locale: 'sw-KE' },
  { code: 'is', name: 'Islandês', flag: '🇮🇸', locale: 'is-IS' },
  { code: 'eo', name: 'Esperanto', flag: '🟢', locale: 'eo' },
  { code: 'cy', name: 'Galês', flag: '🏴', locale: 'cy-GB' },
  { code: 'eu', name: 'Basco', flag: '🇪🇸', locale: 'eu-ES' },
  { code: 'et', name: 'Estoniano', flag: '🇪🇪', locale: 'et-EE' },
  { code: 'lt', name: 'Lituano', flag: '🇱🇹', locale: 'lt-LT' },
  { code: 'ka', name: 'Georgiano', flag: '🇬🇪', locale: 'ka-GE' },
  { code: 'mt', name: 'Maltês', flag: '🇲🇹', locale: 'mt-MT' },
  { code: 'sq', name: 'Albanês', flag: '🇦🇱', locale: 'sq-AL' },
  { code: 'hy', name: 'Armênio', flag: '🇦🇲', locale: 'hy-AM' },
  { code: 'ta', name: 'Tâmil', flag: '🇮🇳', locale: 'ta-IN' },
  { code: 'te', name: 'Telugu', flag: '🇮🇳', locale: 'te-IN' },
  { code: 'kn', name: 'Canarim', flag: '🇮🇳', locale: 'kn-IN' },
  { code: 'km', name: 'Khmer', flag: '🇰🇭', locale: 'km-KH' },
  { code: 'lo', name: 'Lao', flag: '🇱🇦', locale: 'lo-LA' },
  { code: 'my', name: 'Birmanês', flag: '🇲🇲', locale: 'my-MM' },
  { code: 'so', name: 'Somali', flag: '🇸🇴', locale: 'so-SO' },
  { code: 'mi', name: 'Maori', flag: '🇳🇿', locale: 'mi-NZ' },
  { code: 'am', name: 'Amárico', flag: '🇪🇹', locale: 'am-ET' },
  { code: 'mn', name: 'Mongol', flag: '🇲🇳', locale: 'mn-MN' },
  { code: 'pt', name: 'Português', flag: '🇧🇷', locale: 'pt-BR' },
];

const CODES = new Set(LANGUAGES.map((l) => l.code));
export const isLanguage = (code: string) => CODES.has(code);

export const PRESETS = [
  { id: 'babel', name: 'Babel Clássica', description: 'Giro clássico pela Europa, Ásia e Oriente Médio', chain: ['de', 'ru', 'zh-CN', 'ar', 'fr'] },
  { id: 'asia', name: 'Loop Asiático', description: 'Traduções em cadeia por potências asiáticas', chain: ['zh-CN', 'ja', 'ko', 'vi', 'th'] },
  { id: 'nordic', name: 'Rota Nórdica', description: 'Cadeia de dialetos do norte europeu', chain: ['sv', 'no', 'da', 'fi'] },
  { id: 'short', name: 'Cadeia Curta', description: 'Tradução rápida com poucos intermediários', chain: ['es', 'fr'] },
  { id: 'world', name: 'Volta ao Mundo', description: 'Longa jornada por alfabetos diversos', chain: ['ja', 'ru', 'el', 'he', 'hi', 'it', 'es'] },
  {
    id: 'all',
    name: 'Maratona Global 🌍',
    description: 'Cadeia gigante passando por todos os 54 idiomas intermediários!',
    chain: LANGUAGES.map((l) => l.code).filter((c) => c !== 'en' && c !== 'pt'),
  },
];

export interface TranslatorSettings {
  obfuscateNames: boolean;
  doubleBounce: boolean;
  shiftPronouns: boolean;
  censorMatches: boolean;
}

// ---------------------------------------------------------------- filtros de texto
export function obfuscateProperNouns(text: string): string {
  let result = text;
  result = result.replace(/\bRocky\b/gi, 'a fighter');
  result = result.replace(/\bBalboa\b/gi, '');
  result = result.replace(/\bSávio\b/gi, 'a researcher');
  result = result.replace(/\bJoseilson\b/gi, 'a person');
  result = result.replace(/\bTyger\b/gi, 'a creature');

  const words = result.split(/(\s+)/);
  let isSentenceStart = true;
  for (let i = 0; i < words.length; i++) {
    const w = words[i].trim();
    if (w === '') continue;
    if (/[.!?]$/.test(w)) {
      isSentenceStart = true;
      continue;
    }
    if (!isSentenceStart && /^[A-Z][a-zA-Zà-úÀ-Ú]*/.test(w) && w !== 'I' && w.length > 1) words[i] = 'someone';
    isSentenceStart = false;
  }
  return words.join('');
}

export function shiftPronouns(text: string): string {
  const map: [RegExp, string][] = [
    [/\bI am\b/g, 'they are'],
    [/\bI was\b/g, 'they were'],
    [/\bI have\b/g, 'they have'],
    [/\bI had\b/g, 'they had'],
    [/\bI\b/g, 'they'],
    [/\bmy\b/gi, 'their'],
    [/\bme\b/gi, 'them'],
    [/\bmyself\b/gi, 'themselves'],
    [/\byou are\b/gi, 'he is'],
    [/\byou was\b/gi, 'he was'],
    [/\byou\b/gi, 'he'],
    [/\byour\b/gi, 'his'],
  ];
  return map.reduce((acc, [re, repl]) => acc.replace(re, repl), text);
}

export function censorIdenticalWords(original: string, translated: string): string {
  const originalWords = new Set(original.toLowerCase().match(/[a-zA-Zà-úÀ-Ú\d]{4,}/g) || []);
  const placeholders = ['[X]', '[Y]', '[Z]', '[W]', '[K]', '[A]', '[B]', '[C]', '[D]'];
  let i = 0;
  return translated.replace(/[a-zA-Zà-úÀ-Ú\d]{4,}/g, (match) =>
    originalWords.has(match.toLowerCase()) ? placeholders[i++ % placeholders.length] : match,
  );
}

// ---------------------------------------------------------------- fidelidade
export function calculateFidelity(orig: string, trans: string, chainLength: number, rng: Rng = cryptoRng) {
  const lenRatio = Math.min(orig.length, trans.length) / Math.max(orig.length, trans.length, 1);
  const baseDrift = 1 - chainLength * 0.055;
  const randomVariation = 0.85 + (rng.int(1000) / 1000) * 0.2;
  const score = Math.min(99, Math.max(2, Math.round(lenRatio * baseDrift * randomVariation * 100)));
  return { score, ...fidelityStatus(score) };
}

export function fidelityStatus(score: number): { title: string; description: string; tone: 'emerald' | 'sky' | 'yellow' | 'orange' | 'red' } {
  if (score >= 90)
    return { title: 'Fidelidade Quase Perfeita', description: 'O significado atravessou todos os idiomas sem perdas notáveis. Incrível!', tone: 'emerald' };
  if (score >= 75)
    return {
      title: 'Leve Desvio Semântico',
      description: 'Algumas palavras mudaram e houve pequenas alterações de tom, mas a mensagem ainda está bem próxima da original.',
      tone: 'sky',
    };
  if (score >= 50)
    return {
      title: 'Efeito Telefone Sem Fio',
      description: 'O sentido original pegou atalhos e caminhos alternativos. O significado foi parcialmente redefinido no meio do caminho.',
      tone: 'yellow',
    };
  if (score >= 25)
    return { title: 'Mensagem Distorcida', description: 'O texto traduzido virou uma caricatura confusa da ideia original. Apenas fragmentos restaram.', tone: 'orange' };
  return {
    title: 'Torre de Babel / Caos Absoluto',
    description: 'A mensagem foi completamente engolida pelas pontes idiomáticas! O sentido final não tem qualquer relação com o início.',
    tone: 'red',
  };
}

export function randomChain(rng: Rng = cryptoRng): string[] {
  const len = rng.int(4) + 4; // 4 a 7
  const pool = LANGUAGES.map((l) => l.code).filter((c) => c !== 'en' && c !== 'pt');
  return shuffle(rng, pool).slice(0, len);
}

// ---------------------------------------------------------------- tradução
export async function translateText(text: string, from: string, to: string, signal?: AbortSignal): Promise<string> {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${encodeURIComponent(from)}&tl=${encodeURIComponent(to)}&dt=t&q=${encodeURIComponent(text)}`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`Serviço de tradução respondeu ${res.status}`);
  const data = (await res.json()) as [string[][]];
  return data[0].map((x) => x[0]).join('');
}

export type TranslatorEvent =
  | { type: 'start'; steps: { from: string; to: string }[]; preparedText: string }
  | { type: 'step'; index: number; status: 'running'; input: string }
  | { type: 'step'; index: number; status: 'success'; output: string }
  | { type: 'error'; index: number; message: string }
  | { type: 'done'; finalText: string; displayText: string; fidelity: ReturnType<typeof calculateFidelity> };

/** Executa a cadeia emitindo eventos de progresso. */
export async function runChain(
  input: { text: string; chain: string[]; settings: TranslatorSettings },
  emit: (e: TranslatorEvent) => void | Promise<void>,
  signal?: AbortSignal,
  translate = translateText,
) {
  const full = ['en', ...input.chain, 'pt'];
  const steps = full.slice(0, -1).map((from, i) => ({ from, to: full[i + 1] }));

  let current = input.text;
  if (input.settings.shiftPronouns) current = shiftPronouns(current);
  if (input.settings.obfuscateNames) current = obfuscateProperNouns(current);
  await emit({ type: 'start', steps, preparedText: current });

  for (let i = 0; i < steps.length; i++) {
    if (signal?.aborted) return;
    await emit({ type: 'step', index: i, status: 'running', input: current });
    try {
      const isIntermediate = i > 0 && i < steps.length - 1;
      if (input.settings.doubleBounce && isIntermediate) {
        const bounce = i % 2 === 0 ? 'zh-CN' : 'ar';
        const mid = await translate(current, steps[i].from, bounce, signal);
        current = await translate(mid, bounce, steps[i].to, signal);
      } else {
        current = await translate(current, steps[i].from, steps[i].to, signal);
      }
      await emit({ type: 'step', index: i, status: 'success', output: current });
    } catch (err) {
      if (signal?.aborted) return;
      await emit({ type: 'error', index: i, message: err instanceof Error ? err.message : 'Erro na tradução' });
      return;
    }
  }

  await emit({
    type: 'done',
    finalText: current,
    displayText: input.settings.censorMatches ? censorIdenticalWords(input.text, current) : current,
    fidelity: calculateFidelity(input.text, current, input.chain.length),
  });
}

/** Quantas chamadas ao serviço de tradução a cadeia vai fazer. */
export function countCalls(chainLength: number, doubleBounce: boolean) {
  const steps = chainLength + 1;
  return steps + (doubleBounce ? Math.max(0, steps - 2) : 0);
}
