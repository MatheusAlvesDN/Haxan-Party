// Gera scripts/seed.sql a partir de scripts/seed_data.json (conteúdo oficial dos jogos).
// Apaga somente o conteúdo OFICIAL (owner_id IS NULL); temas customizados de usuários são preservados.
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(path.join(SCRIPT_DIR, 'seed_data.json'), 'utf-8'));

const q = (v) => (v === null || v === undefined ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const out = [];

out.push(`DELETE FROM questions WHERE theme_id IN (SELECT id FROM themes WHERE owner_id IS NULL);`);
out.push(`DELETE FROM impostor_scenarios WHERE theme_id IN (SELECT id FROM themes WHERE owner_id IS NULL);`);
out.push(`DELETE FROM whoami_personalities WHERE theme_id IN (SELECT id FROM themes WHERE owner_id IS NULL);`);
out.push(`DELETE FROM supertrunfo_attributes WHERE theme_id IN (SELECT id FROM themes WHERE owner_id IS NULL);`);
out.push(`DELETE FROM supertrunfo_cards WHERE theme_id IN (SELECT id FROM themes WHERE owner_id IS NULL);`);
out.push(`DELETE FROM themes WHERE owner_id IS NULL;`);

// Jogos: upsert (não apagar, pois temas custom referenciam games)
data.games.forEach((g, gi) => {
  out.push(
    `INSERT INTO games (id, name, description, icon, sort_order) VALUES (${q(g.id)}, ${q(g.name)}, ${q(g.description)}, ${q(g.icon || 'Gamepad2')}, ${gi}) ` +
      `ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description, icon=excluded.icon, sort_order=excluded.sort_order;`,
  );
});

const counts = { themes: 0, questions: 0, scenarios: 0, personalities: 0, stAttributes: 0, stCards: 0 };

function insertBatched(table, cols, rows) {
  const BATCH = 200;
  for (let i = 0; i < rows.length; i += BATCH) {
    const chunk = rows.slice(i, i + BATCH);
    out.push(`INSERT INTO ${table} (${cols.join(', ')}) VALUES\n${chunk.map((r) => `(${r.map(q).join(', ')})`).join(',\n')};`);
  }
}

for (const g of data.games) {
  (g.themes || []).forEach((t, ti) => {
    out.push(
      `INSERT INTO themes (id, original_theme_id, game_id, owner_id, name, description, color, text_color, button_color, icon, is_active, sort_order) VALUES ` +
        `(${q(`${g.id}_${t.id}`)}, ${q(t.id)}, ${q(g.id)}, NULL, ${q(t.name)}, ${q(t.description)}, ${q(t.color || 'bg-slate-200')}, ${q(t.textColor || 'text-slate-900')}, ${q(t.buttonColor)}, ${q(t.icon || 'Star')}, 1, ${ti});`,
    );
    counts.themes++;
  });

  const qRows = [];
  for (const [orig, list] of Object.entries(g.questionsByTheme || {})) {
    for (const content of list) qRows.push([`${g.id}_${orig}`, content]);
  }
  insertBatched('questions', ['theme_id', 'content'], qRows);
  counts.questions += qRows.length;

  const sRows = [];
  for (const [orig, list] of Object.entries(g.scenariosByTheme || {})) {
    const target = orig === 'default' ? 'free' : orig; // 'default' do impostor mapeia para o tema 'free'
    for (const s of list) sRows.push([`${g.id}_${target}`, s.honest, JSON.stringify(s.impostorVariations || [])]);
  }
  insertBatched('impostor_scenarios', ['theme_id', 'honest', 'impostor_variations'], sRows);
  counts.scenarios += sRows.length;

  const pRows = [];
  for (const [orig, list] of Object.entries(g.personalitiesByTheme || {})) {
    for (const name of list) pRows.push([`${g.id}_${orig}`, name]);
  }
  insertBatched('whoami_personalities', ['theme_id', 'name'], pRows);
  counts.personalities += pRows.length;

  const attrRows = [];
  for (const [orig, list] of Object.entries(g.attributesByTheme || {})) {
    list.forEach((a, idx) => {
      attrRows.push([`${g.id}_${orig}`, a.key, a.name, a.unit || '', a.higherWins === false ? 0 : 1, idx]);
    });
  }
  insertBatched('supertrunfo_attributes', ['theme_id', 'key', 'name', 'unit', 'higher_wins', 'sort_order'], attrRows);
  counts.stAttributes += attrRows.length;

  const cardRows = [];
  for (const [orig, list] of Object.entries(g.cardsByTheme || {})) {
    for (const c of list) {
      cardRows.push([`${g.id}_${orig}`, c.name, c.subtitle || '', c.isSuperTrunfo ? 1 : 0, JSON.stringify(c.values || {})]);
    }
  }
  insertBatched('supertrunfo_cards', ['theme_id', 'name', 'subtitle', 'is_super_trunfo', 'values_json'], cardRows);
  counts.stCards += cardRows.length;
}

fs.writeFileSync(path.join(SCRIPT_DIR, 'seed.sql'), out.join('\n') + '\n', 'utf-8');
console.log('seed.sql gerado:', { games: data.games.length, ...counts });
