// Geração de temas com Gemini no servidor (chave fica em secret, não mais no localStorage do usuário).
// Prompts portados de src/utils/geminiService.ts dos frontends.
import { Hono } from 'hono';
import { z } from 'zod';
import type { AppEnv, Env } from '../types';
import { body, fail } from '../lib/http';
import { currentUser, requireAuth } from '../auth/middleware';

const GEMINI_MODEL = 'gemini-2.5-flash';

const PROMPTS: Record<string, (input: string) => string> = {
  classic: (input) => `Você é um gerador de temas para o jogo party game ITO.
No ITO clássico, cada jogador recebe um número secreto de 1 a 100. Eles devem dar dicas de acordo com o tema selecionado para representar a intensidade do seu número (1 é o menor/pior/mais fraco, 100 é o maior/melhor/mais forte).
Gere um tema baseado no seguinte conceito fornecido pelo usuário: "${input}".
Retorne OBRIGATORIAMENTE um objeto JSON com o formato exato:
{
  "name": "Nome curto do tema (máx 24 caracteres)",
  "description": "Breve descrição (máx 60 caracteres)",
  "questions": [
    "Lista de 8 a 12 perguntas/desafios subjetivos e engraçados adequados para ordenar de 1 a 100 (ex: 'O quão perigoso é...', 'Nível de chatice de...', 'Útil numa ilha deserta', etc.)"
  ]
}`,
  whoami: (input) => `Você é um gerador de temas para o jogo "Quem Sou Eu?" (Who Am I).
Cada jogador tenta adivinhar qual celebridade, personagem, profissão, objeto ou animal é, fazendo perguntas para o grupo.
Gere um tema baseado no seguinte conceito fornecido pelo usuário: "${input}".
Retorne OBRIGATORIAMENTE um objeto JSON com o formato exato:
{
  "name": "Nome curto do tema (ex: Desenhos dos anos 90, Deuses Mitológicos - máx 24 caracteres)",
  "description": "Breve descrição do tema (máx 60 caracteres)",
  "personalities": [
    "Lista de 15 a 25 personalidades, famosos, personagens fictícios, ou coisas conhecidas que se encaixem perfeitamente nesse tema."
  ]
}`,
  impostor: (input) => `Você é um gerador de temas para o jogo "Impostor" (estilo Spyfall/Undercover).
Neste jogo, a maioria dos jogadores recebe uma palavra secreta idêntica (Cesta dos Honestos), mas um jogador recebe uma palavra sutilmente diferente (Cesta do Impostor).
Gere um tema baseado no seguinte conceito fornecido pelo usuário: "${input}".
Retorne OBRIGATORIAMENTE um objeto JSON com o formato exato:
{
  "name": "Nome curto do tema (máx 24 caracteres)",
  "description": "Breve descrição (ex: 'Cuidado com os falsos cognatos' - máx 60 caracteres)",
  "scenarios": [
    {
      "honest": "Palavra/conceito para o jogador honesto (ex: 'Teatro')",
      "impostor": "Palavra/conceito sutilmente diferente para o impostor (ex: 'Cinema')"
    },
    {
      "honest": "Outro exemplo honesto (ex: 'Cachorro')",
      "impostor": "Outro exemplo impostor (ex: 'Lobo')"
    }
  ]
}
Gere entre 8 e 12 cenários que sejam sutilmente parecidos, mas diferentes o suficiente para gerar suspeita durante a rodada.`,
  whatdoyouknow: (input) => `Você é um gerador de temas para o jogo party game "O Que Você Sabe?" (What Do You Know).
Neste jogo, um jogador da vez responde a perguntas instigantes ou engraçadas sobre si mesmo ou sobre a amizade/convivência do grupo.
Gere um tema baseado no seguinte conceito fornecido pelo usuário: "${input}".
Retorne OBRIGATORIAMENTE um objeto JSON com o formato exato:
{
  "name": "Nome curto do tema (máx 24 caracteres)",
  "description": "Breve descrição (máx 60 caracteres)",
  "questions": [
    "Lista de 10 a 15 perguntas pessoais, engraçadas ou hipotéticas que gerem boas conversas entre amigos (ex: 'O que eu faria se...', 'Qual o meu maior...', 'Quem daqui...')"
  ]
}`,
  translator: (input) => `Você é um gerador de frases e desafios para o jogo "Telefone Sem Fio / Tradutor" (Translator Chain).
Neste jogo, uma frase inicial passa por uma cadeia de traduções em vários idiomas e volta distorcida e engraçada.
Gere um conjunto de frases baseado no seguinte conceito fornecido pelo usuário: "${input}".
Retorne OBRIGATORIAMENTE um objeto JSON com o formato exato:
{
  "name": "Nome curto da coleção de frases (máx 24 caracteres)",
  "description": "Breve descrição (máx 60 caracteres)",
  "phrases": [
    "Lista de 8 a 12 frases criativas, ditados populares, citações ou expressões com duplos sentidos que fiquem muito engraçadas ao serem traduzidas várias vezes."
  ]
}`,
  supertrunfo: (input) => `Você é um gerador de baralhos temáticos para o jogo "Super Trunfo".
Cada tema possui 4 atributos numéricos e uma lista de 12 a 16 cartas, onde exatamente 1 carta é marcada como "isSuperTrunfo": true (a carta mais icônica/suprema do tema).
Gere um baralho completo baseado no seguinte conceito fornecido pelo usuário: "${input}".
Retorne OBRIGATORIAMENTE um objeto JSON com o formato exato:
{
  "name": "Nome curto do tema (máx 24 caracteres)",
  "description": "Breve descrição do baralho (máx 60 caracteres)",
  "attributes": [
    { "key": "attr_1", "name": "Nome do Atributo 1", "unit": "unidade (ex: km/h, pts, anos)", "higherWins": true },
    { "key": "attr_2", "name": "Nome do Atributo 2", "unit": "pts", "higherWins": true },
    { "key": "attr_3", "name": "Nome do Atributo 3", "unit": "pts", "higherWins": true },
    { "key": "attr_4", "name": "Nome do Atributo 4", "unit": "pts", "higherWins": true }
  ],
  "cards": [
    {
      "name": "Nome da Carta",
      "subtitle": "Subtítulo ou categoria curta",
      "isSuperTrunfo": true,
      "values": { "attr_1": 99, "attr_2": 95, "attr_3": 90, "attr_4": 100 }
    }
  ]
}
Regras:
- Crie exatamente 4 atributos relevantes ao tema com chaves simples (snake_case).
- Crie entre 12 e 16 cartas variadas e equilibradas, todas contendo valores numéricos para cada uma das 4 chaves em "values".
- Apenas 1 carta deve ter "isSuperTrunfo": true; todas as outras devem ter "isSuperTrunfo": false.`,
};

async function callGemini(env: Env, prompt: string): Promise<unknown> {
  if (!env.GEMINI_API_KEY) fail(500, 'IA não configurada no servidor');
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json' },
    }),
  });
  if (!res.ok) {
    console.error('Gemini error', res.status, await res.text());
    fail(502, 'Falha ao gerar com IA. Tente novamente.');
  }
  const json = (await res.json()) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) fail(502, 'A IA retornou uma resposta vazia.');
  try {
    return JSON.parse(text.trim());
  } catch {
    fail(502, 'A IA retornou um formato inválido.');
  }
}

export const ai = new Hono<AppEnv>();
ai.use('*', requireAuth);

ai.post('/generate', async (c) => {
  const { kind, prompt } = await body(
    c,
    z.object({
      kind: z.enum(['classic', 'whoami', 'impostor', 'whatdoyouknow', 'translator', 'supertrunfo']),
      prompt: z.string().trim().min(2).max(300),
    }),
  );
  const user = currentUser(c);
  const limit = Number(user.isGuest ? c.env.AI_DAILY_LIMIT_GUEST : c.env.AI_DAILY_LIMIT_USER) || 0;
  const day = new Date().toISOString().slice(0, 10);
  if (limit <= 0) fail(403, 'Geração com IA indisponível.');

  // Reserva uma unidade da cota antes de chamar a IA (atômico).
  const used = await c.env.DB.prepare(
    `INSERT INTO ai_usage (user_id, day, count) VALUES (?1, ?2, 1)
     ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1 WHERE count < ?3
     RETURNING count`,
  )
    .bind(user.id, day, limit)
    .first<{ count: number }>();
  if (!used)
    fail(429, user.isGuest ? 'Limite diário de IA atingido. Crie uma conta para gerar mais temas.' : 'Limite diário de IA atingido.');

  try {
    const result = await callGemini(c.env, PROMPTS[kind](prompt));
    return c.json({ result, remaining: Math.max(limit - used.count, 0) });
  } catch (err) {
    // devolve a cota se a chamada falhou
    await c.env.DB.prepare('UPDATE ai_usage SET count = max(count - 1, 0) WHERE user_id = ? AND day = ?').bind(user.id, day).run();
    throw err;
  }
});
