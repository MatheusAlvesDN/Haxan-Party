import type { Env } from '../types';

let initialized = false;
let initPromise: Promise<void> | null = null;

/**
 * Garante que o jogo 'supertrunfo', suas tabelas e temas iniciais existam no banco D1,
 * mesmo que a migração 0005 ainda não tenha sido aplicada manualmente.
 */
export async function ensureSuperTrunfoSchema(env: Env): Promise<void> {
  if (initialized) return;
  if (initPromise) return initPromise;
  initPromise = (async () => {
    try {
    await env.DB.batch([
      env.DB.prepare(
        `INSERT OR IGNORE INTO games (id, name, description, icon, sort_order)
         VALUES ('supertrunfo', 'Super Trunfo', 'Dispute cartas escolhendo o melhor atributo do tema!', 'Layers', 5)`,
      ),
      env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS supertrunfo_attributes (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
          key TEXT NOT NULL,
          name TEXT NOT NULL,
          unit TEXT NOT NULL DEFAULT '',
          higher_wins INTEGER NOT NULL DEFAULT 1,
          sort_order INTEGER NOT NULL DEFAULT 0
        )`,
      ),
      env.DB.prepare(
        `CREATE INDEX IF NOT EXISTS idx_st_attributes_theme ON supertrunfo_attributes(theme_id, sort_order)`,
      ),
      env.DB.prepare(
        `CREATE TABLE IF NOT EXISTS supertrunfo_cards (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          theme_id TEXT NOT NULL REFERENCES themes(id) ON DELETE CASCADE,
          name TEXT NOT NULL,
          subtitle TEXT NOT NULL DEFAULT '',
          image_url TEXT,
          is_super_trunfo INTEGER NOT NULL DEFAULT 0,
          values_json TEXT NOT NULL DEFAULT '{}'
        )`,
      ),
      env.DB.prepare(
        `CREATE INDEX IF NOT EXISTS idx_st_cards_theme ON supertrunfo_cards(theme_id)`,
      ),
    ]);

    // Garante que a coluna image_url exista em themes e supertrunfo_cards em bancos já existentes
    const [themeCols, cardCols] = await Promise.all([
      env.DB.prepare(`PRAGMA table_info(themes)`).all<{ name: string }>(),
      env.DB.prepare(`PRAGMA table_info(supertrunfo_cards)`).all<{ name: string }>(),
    ]);
    if (!themeCols.results.some((c) => c.name === 'image_url')) {
      await env.DB.prepare(`ALTER TABLE themes ADD COLUMN image_url TEXT`).run();
    }
    if (!cardCols.results.some((c) => c.name === 'image_url')) {
      await env.DB.prepare(`ALTER TABLE supertrunfo_cards ADD COLUMN image_url TEXT`).run();
    }

    const existingThemes = await env.DB.prepare(
      `SELECT COUNT(*) AS n FROM themes WHERE game_id = 'supertrunfo' AND owner_id IS NULL`,
    ).first<{ n: number }>();

    if ((existingThemes?.n ?? 0) === 0) {
      await env.DB.batch([
        env.DB.prepare(
          `INSERT OR IGNORE INTO themes (
            id, original_theme_id, game_id, owner_id, name, description, color, text_color, button_color, icon, is_active, sort_order
          ) VALUES (
            'supertrunfo_carros', 'carros', 'supertrunfo', NULL, 'Super Carros',
            'Máquinas lendárias disputando velocidade máxima, potência, aceleração e peso.',
            'bg-amber-100', 'text-amber-900', 'bg-amber-600', 'Zap', 1, 1
          )`,
        ),
        env.DB.prepare(
          `INSERT INTO supertrunfo_attributes (theme_id, key, name, unit, higher_wins, sort_order) VALUES
            ('supertrunfo_carros', 'velocidade', 'Velocidade Máxima', 'km/h', 1, 0),
            ('supertrunfo_carros', 'potencia', 'Potência', 'cv', 1, 1),
            ('supertrunfo_carros', 'zero_a_cem', '0 a 100 km/h', 's', 0, 2),
            ('supertrunfo_carros', 'peso', 'Peso', 'kg', 0, 3)`,
        ),
        env.DB.prepare(
          `INSERT INTO supertrunfo_cards (theme_id, name, subtitle, is_super_trunfo, values_json) VALUES
            ('supertrunfo_carros', 'Koenigsegg Jesko Absolut', 'Suécia • Hypercar', 1, '{"velocidade":531,"potencia":1600,"zero_a_cem":2.5,"peso":1390}'),
            ('supertrunfo_carros', 'Bugatti Chiron Super Sport', 'França • W16 Quad-Turbo', 0, '{"velocidade":490,"potencia":1600,"zero_a_cem":2.4,"peso":1978}'),
            ('supertrunfo_carros', 'Hennessey Venom F5', 'EUA • V8 Twin-Turbo', 0, '{"velocidade":484,"potencia":1842,"zero_a_cem":2.6,"peso":1385}'),
            ('supertrunfo_carros', 'SSC Tuatara', 'EUA • Aero Hypercar', 0, '{"velocidade":475,"potencia":1750,"zero_a_cem":2.5,"peso":1247}'),
            ('supertrunfo_carros', 'Rimac Nevera', 'Croácia • Elétrico Quádruplo', 0, '{"velocidade":412,"potencia":1914,"zero_a_cem":1.8,"peso":2300}'),
            ('supertrunfo_carros', 'Aston Martin Valkyrie', 'Reino Unido • V12 Cosworth', 0, '{"velocidade":402,"potencia":1176,"zero_a_cem":2.5,"peso":1030}'),
            ('supertrunfo_carros', 'McLaren Speedtail', 'Reino Unido • Hybrid Streamliner', 0, '{"velocidade":403,"potencia":1070,"zero_a_cem":2.9,"peso":1430}'),
            ('supertrunfo_carros', 'Ferrari SF90 Stradale', 'Itália • V8 PHEV', 0, '{"velocidade":340,"potencia":1000,"zero_a_cem":2.5,"peso":1570}'),
            ('supertrunfo_carros', 'Lamborghini Revuelto', 'Itália • V12 Híbrido', 0, '{"velocidade":350,"potencia":1015,"zero_a_cem":2.5,"peso":1772}'),
            ('supertrunfo_carros', 'Porsche 918 Spyder', 'Alemanha • V8 Híbrido', 0, '{"velocidade":345,"potencia":887,"zero_a_cem":2.6,"peso":1674}'),
            ('supertrunfo_carros', 'Pagani Huayra BC', 'Itália • V12 AMG', 0, '{"velocidade":380,"potencia":800,"zero_a_cem":2.8,"peso":1218}'),
            ('supertrunfo_carros', 'Gordon Murray T.50', 'Reino Unido • Fan Car V12', 0, '{"velocidade":368,"potencia":663,"zero_a_cem":2.8,"peso":986}'),
            ('supertrunfo_carros', 'Lotus Evija', 'Reino Unido • Hyper EV', 0, '{"velocidade":350,"potencia":2039,"zero_a_cem":2.8,"peso":1887}'),
            ('supertrunfo_carros', 'Mercedes-AMG ONE', 'Alemanha • Motor F1 Turbo', 0, '{"velocidade":352,"potencia":1063,"zero_a_cem":2.9,"peso":1695}'),
            ('supertrunfo_carros', 'McLaren P1', 'Reino Unido • Holy Trinity', 0, '{"velocidade":350,"potencia":916,"zero_a_cem":2.8,"peso":1450}'),
            ('supertrunfo_carros', 'Ferrari LaFerrari', 'Itália • V12 HY-KERS', 0, '{"velocidade":352,"potencia":963,"zero_a_cem":2.6,"peso":1585}')`,
        ),
        env.DB.prepare(
          `INSERT OR IGNORE INTO themes (
            id, original_theme_id, game_id, owner_id, name, description, color, text_color, button_color, icon, is_active, sort_order
          ) VALUES (
            'supertrunfo_criaturas', 'criaturas', 'supertrunfo', NULL, 'Criaturas Míticas',
            'Monstros, deuses e bestas lendárias das mitologias mundiais.',
            'bg-purple-100', 'text-purple-900', 'bg-purple-600', 'Sparkles', 1, 2
          )`,
        ),
        env.DB.prepare(
          `INSERT INTO supertrunfo_attributes (theme_id, key, name, unit, higher_wins, sort_order) VALUES
            ('supertrunfo_criaturas', 'forca', 'Força Bruta', 'pts', 1, 0),
            ('supertrunfo_criaturas', 'magia', 'Poder Mágico', 'pts', 1, 1),
            ('supertrunfo_criaturas', 'velocidade', 'Agilidade', 'pts', 1, 2),
            ('supertrunfo_criaturas', 'raridade', 'Nível de Ameaça', 'pts', 1, 3)`,
        ),
        env.DB.prepare(
          `INSERT INTO supertrunfo_cards (theme_id, name, subtitle, is_super_trunfo, values_json) VALUES
            ('supertrunfo_criaturas', 'Dragão Ancestral Bahamut', 'Rei dos Dragões • Celestial', 1, '{"forca":99,"magia":98,"velocidade":92,"raridade":100}'),
            ('supertrunfo_criaturas', 'Jörmungandr', 'Mitologia Nórdica • Serpente do Mundo', 0, '{"forca":98,"magia":85,"velocidade":75,"raridade":96}'),
            ('supertrunfo_criaturas', 'Fênix Primordial', 'Mitologia Egípcia/Grega • Fogo Eterno', 0, '{"forca":72,"magia":99,"velocidade":98,"raridade":95}'),
            ('supertrunfo_criaturas', 'Kraken Abissal', 'Folclore Nórdico • Terror dos Mares', 0, '{"forca":96,"magia":70,"velocidade":68,"raridade":90}'),
            ('supertrunfo_criaturas', 'Fenrir', 'Mitologia Nórdica • Lobo Colossal', 0, '{"forca":95,"magia":80,"velocidade":94,"raridade":94}'),
            ('supertrunfo_criaturas', 'Hidra de Lerna', 'Mitologia Grega • Regeneração', 0, '{"forca":91,"magia":84,"velocidade":65,"raridade":88}'),
            ('supertrunfo_criaturas', 'Anúbis Guardião', 'Mitologia Egípcia • Senhor do Submundo', 0, '{"forca":84,"magia":96,"velocidade":82,"raridade":93}'),
            ('supertrunfo_criaturas', 'Quetzalcóatl', 'Mitologia Asteca • Serpente Emplumada', 0, '{"forca":88,"magia":95,"velocidade":93,"raridade":92}'),
            ('supertrunfo_criaturas', 'Cérbero', 'Mitologia Grega • Cão de Hades', 0, '{"forca":90,"magia":76,"velocidade":86,"raridade":87}'),
            ('supertrunfo_criaturas', 'Kitsune de Nove Caudas', 'Folclore Japonês • Espírito Ilusionista', 0, '{"forca":68,"magia":97,"velocidade":95,"raridade":89}'),
            ('supertrunfo_criaturas', 'Leviatã', 'Tradição Antiga • Soberano Oceânico', 0, '{"forca":97,"magia":88,"velocidade":78,"raridade":95}'),
            ('supertrunfo_criaturas', 'Pégaso Real', 'Mitologia Grega • Corcel Alado', 0, '{"forca":76,"magia":82,"velocidade":99,"raridade":84}'),
            ('supertrunfo_criaturas', 'Medusa Górgona', 'Mitologia Grega • Olhar Petrificante', 0, '{"forca":74,"magia":92,"velocidade":81,"raridade":86}'),
            ('supertrunfo_criaturas', 'Minotauro de Creta', 'Mitologia Grega • Fera do Labirinto', 0, '{"forca":89,"magia":55,"velocidade":79,"raridade":80}'),
            ('supertrunfo_criaturas', 'Grifo Imperial', 'Mitologia Persa • Águia e Leão', 0, '{"forca":85,"magia":72,"velocidade":91,"raridade":82}'),
            ('supertrunfo_criaturas', 'Boitatá', 'Folclore Brasileiro • Serpente de Fogo', 0, '{"forca":83,"magia":90,"velocidade":88,"raridade":85}')`,
        ),
      ]);
    }
    initialized = true;
    } catch (err) {
      console.error('Erro ao garantir schema do Super Trunfo:', err);
    } finally {
      initPromise = null;
    }
  })();
  return initPromise;
}
