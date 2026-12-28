// Serviço de consulta em tempo real ao Wikidata (SPARQL + wbsearchentities) para o modo "Joguei Com".

const WIKIDATA_API = 'https://www.wikidata.org/w/api.php';
const WIKIDATA_SPARQL = 'https://query.wikidata.org/sparql';
const USER_AGENT = 'HaxanParty/1.0 (https://party.haxan.com.br)';

const QID_RE = /^Q\d+$/;

export interface FootballSearchResult {
  qid: string;
  name: string;
  description: string;
  imageUrl: string | null;
}

export interface ClubStint {
  clubQid: string;
  clubName: string;
  startYear: number | null;
  endYear: number | null;
}

export interface RelatedPlayer {
  qid: string;
  name: string;
  clubName: string;
  imageUrl: string | null;
  sitelinks: number;
}

export interface FootballerDetails {
  qid: string;
  name: string;
  aliases: string[];
  description: string;
  imageUrl: string | null;
  clubs: ClubStint[];
  teammates: RelatedPlayer[];
  nonTeammates: RelatedPlayer[];
}

export interface PairValidationResult {
  playedTogether: boolean;
  sharedClubs: { clubName: string; period: string }[];
}

interface SparqlBinding {
  [key: string]: { type: string; value: string } | undefined;
}

async function runSparql(query: string): Promise<SparqlBinding[]> {
  const url = `${WIKIDATA_SPARQL}?format=json&query=${encodeURIComponent(query)}`;
  const res = await fetch(url, {
    headers: {
      Accept: 'application/sparql-results+json',
      'User-Agent': USER_AGENT,
    },
  });
  if (!res.ok) {
    throw new Error(`Wikidata SPARQL retornou HTTP ${res.status}`);
  }
  const data = (await res.json()) as { results?: { bindings?: SparqlBinding[] } };
  return data.results?.bindings ?? [];
}

function commonsImageUrl(raw: string | undefined): string | null {
  if (!raw) return null;
  // Wikidata retorna http://commons.wikimedia.org/wiki/Special:FilePath/...
  return raw.replace(/^http:\/\//, 'https://');
}

function parseYear(val: string | undefined): number | null {
  if (!val) return null;
  const m = val.match(/^(-?\d{4})/);
  return m ? Number(m[1]) : null;
}

/** Busca futebolistas no Wikidata pelo nome. */
export async function searchFootballers(query: string): Promise<FootballSearchResult[]> {
  const q = query.trim();
  if (q.length < 2) return [];

  const searchUrl = `${WIKIDATA_API}?action=wbsearchentities&search=${encodeURIComponent(q)}&language=pt&uselang=pt&format=json&limit=15&type=item`;
  const res = await fetch(searchUrl, {
    headers: { 'User-Agent': USER_AGENT },
  });
  if (!res.ok) throw new Error(`Wikidata search retornou HTTP ${res.status}`);

  const json = (await res.json()) as {
    search?: { id: string; label?: string; description?: string }[];
  };
  const candidates = (json.search ?? []).filter((item) => QID_RE.test(item.id));
  if (candidates.length === 0) return [];

  const values = candidates.map((c) => `wd:${c.id}`).join(' ');
  const sparql = `
SELECT ?player ?playerLabel ?playerDescription ?image WHERE {
  VALUES ?player { ${values} }
  ?player wdt:P106 wd:Q937857 .
  OPTIONAL { ?player wdt:P18 ?image . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "pt,en". }
}`;
  const bindings = await runSparql(sparql);
  const byQid = new Map<string, FootballSearchResult>();
  for (const b of bindings) {
    const uri = b.player?.value ?? '';
    const qid = uri.split('/').pop() ?? '';
    if (!QID_RE.test(qid) || byQid.has(qid)) continue;
    byQid.set(qid, {
      qid,
      name: b.playerLabel?.value ?? qid,
      description: b.playerDescription?.value ?? '',
      imageUrl: commonsImageUrl(b.image?.value),
    });
  }

  // Preserva a ordem de relevância do wbsearchentities
  return candidates
    .map((c) => byQid.get(c.id))
    .filter((item): item is FootballSearchResult => Boolean(item));
}

function overlaps(aStart: number | null, aEnd: number | null, bStart: number | null, bEnd: number | null, nowYear: number): boolean {
  if (aStart === null || bStart === null) return false;
  const effAEnd = aEnd ?? nowYear;
  const effBEnd = bEnd ?? nowYear;
  return aStart <= effBEnd && effAEnd >= bStart;
}

/** Carrega detalhes, clubes, aliases, ex-companheiros e não-companheiros de um futebolista. */
export async function getFootballerDetails(qid: string): Promise<FootballerDetails> {
  if (!QID_RE.test(qid)) throw new Error('QID inválido.');
  const nowYear = new Date().getUTCFullYear();

  const infoQuery = `
SELECT ?name ?desc ?image ?aliasPt ?aliasEn WHERE {
  BIND(wd:${qid} AS ?p)
  ?p wdt:P106 wd:Q937857 .
  OPTIONAL { ?p rdfs:label ?namePt . FILTER(LANG(?namePt) = "pt") }
  OPTIONAL { ?p rdfs:label ?nameEn . FILTER(LANG(?nameEn) = "en") }
  BIND(COALESCE(?namePt, ?nameEn) AS ?name)
  OPTIONAL { ?p schema:description ?descPt . FILTER(LANG(?descPt) = "pt") }
  OPTIONAL { ?p schema:description ?descEn . FILTER(LANG(?descEn) = "en") }
  BIND(COALESCE(?descPt, ?descEn, "") AS ?desc)
  OPTIONAL { ?p wdt:P18 ?image . }
  OPTIONAL { ?p skos:altLabel ?aliasPt . FILTER(LANG(?aliasPt) = "pt") }
  OPTIONAL { ?p skos:altLabel ?aliasEn . FILTER(LANG(?aliasEn) = "en") }
}`;

  const clubsQuery = `
SELECT ?club ?clubLabel ?start ?end WHERE {
  wd:${qid} p:P54 ?stmt .
  ?stmt ps:P54 ?club .
  FILTER NOT EXISTS { ?club wdt:P31/wdt:P279* wd:Q1194951 . }
  FILTER NOT EXISTS { ?club wdt:P31/wdt:P279* wd:Q6979593 . }
  OPTIONAL { ?stmt pq:P580 ?start . }
  OPTIONAL { ?stmt pq:P582 ?end . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "pt,en". }
}
ORDER BY ?start`;

  const [infoRows, clubRows] = await Promise.all([runSparql(infoQuery), runSparql(clubsQuery)]);

  if (infoRows.length === 0) {
    throw new Error('Futebolista não encontrado no Wikidata.');
  }

  const name = infoRows[0].name?.value ?? qid;
  const description = infoRows[0].desc?.value ?? '';
  const imageUrl = commonsImageUrl(infoRows[0].image?.value);
  const aliasSet = new Set<string>([name]);
  for (const r of infoRows) {
    if (r.aliasPt?.value) aliasSet.add(r.aliasPt.value);
    if (r.aliasEn?.value) aliasSet.add(r.aliasEn.value);
  }

  const clubs: ClubStint[] = [];
  for (const r of clubRows) {
    const clubQid = (r.club?.value ?? '').split('/').pop() ?? '';
    if (!QID_RE.test(clubQid)) continue;
    const clubName = r.clubLabel?.value ?? clubQid;
    const startYear = parseYear(r.start?.value);
    const endYear = parseYear(r.end?.value);
    clubs.push({ clubQid, clubName, startYear, endYear });
  }

  // Deduplica clubes com mesmos anos
  const datedClubs = clubs.filter((c) => c.startYear !== null);
  const uniqueClubQids = [...new Set(clubs.map((c) => c.clubQid))].slice(0, 15);

  if (uniqueClubQids.length === 0) {
    return {
      qid,
      name,
      aliases: [...aliasSet],
      description,
      imageUrl,
      clubs,
      teammates: [],
      nonTeammates: [],
    };
  }

  const clubsValues = uniqueClubQids.map((id) => `wd:${id}`).join(' ');
  // Busca jogadores populares que passaram pelos mesmos clubes para classificar em companheiros vs não-companheiros
  const relatedQuery = `
SELECT ?other ?otherLabel ?club ?clubLabel ?start ?end ?image ?sitelinks WHERE {
  VALUES ?club { ${clubsValues} }
  ?other p:P54 ?stmt .
  ?stmt ps:P54 ?club .
  ?other wdt:P106 wd:Q937857 .
  FILTER(?other != wd:${qid})
  OPTIONAL { ?stmt pq:P580 ?start . }
  OPTIONAL { ?stmt pq:P582 ?end . }
  OPTIONAL { ?other wdt:P18 ?image . }
  ?other wikibase:sitelinks ?sitelinks .
  FILTER(?sitelinks >= 15)
  SERVICE wikibase:label { bd:serviceParam wikibase:language "pt,en". }
}
ORDER BY DESC(?sitelinks)
LIMIT 180`;

  const relatedRows = await runSparql(relatedQuery);

  // Agrupa passagens dos candidatos nos clubes de M
  const candidateMap = new Map<
    string,
    {
      qid: string;
      name: string;
      imageUrl: string | null;
      sitelinks: number;
      stints: { clubQid: string; clubName: string; startYear: number | null; endYear: number | null }[];
    }
  >();

  for (const r of relatedRows) {
    const oQid = (r.other?.value ?? '').split('/').pop() ?? '';
    const cQid = (r.club?.value ?? '').split('/').pop() ?? '';
    if (!QID_RE.test(oQid) || !QID_RE.test(cQid)) continue;
    let entry = candidateMap.get(oQid);
    if (!entry) {
      entry = {
        qid: oQid,
        name: r.otherLabel?.value ?? oQid,
        imageUrl: commonsImageUrl(r.image?.value),
        sitelinks: Number(r.sitelinks?.value ?? 0),
        stints: [],
      };
      candidateMap.set(oQid, entry);
    }
    entry.stints.push({
      clubQid: cQid,
      clubName: r.clubLabel?.value ?? cQid,
      startYear: parseYear(r.start?.value),
      endYear: parseYear(r.end?.value),
    });
  }

  const teammates: RelatedPlayer[] = [];
  const nonTeammates: RelatedPlayer[] = [];

  for (const cand of candidateMap.values()) {
    let matchedClub: string | null = null;
    let unknownDatesInSharedClub = false;

    for (const cs of cand.stints) {
      const mySameClubStints = clubs.filter((mc) => mc.clubQid === cs.clubQid);
      for (const mc of mySameClubStints) {
        if (mc.startYear === null || cs.startYear === null) {
          unknownDatesInSharedClub = true;
        } else if (overlaps(mc.startYear, mc.endYear, cs.startYear, cs.endYear, nowYear)) {
          matchedClub = cs.clubName;
          break;
        }
      }
      if (matchedClub) break;
    }

    if (matchedClub) {
      teammates.push({
        qid: cand.qid,
        name: cand.name,
        clubName: matchedClub,
        imageUrl: cand.imageUrl,
        sitelinks: cand.sitelinks,
      });
    } else if (!unknownDatesInSharedClub && datedClubs.length > 0) {
      // Passou por algum clube do jogador misterioso em outra época e nunca sobrepôs datas
      nonTeammates.push({
        qid: cand.qid,
        name: cand.name,
        clubName: cand.stints[0]?.clubName ?? '',
        imageUrl: cand.imageUrl,
        sitelinks: cand.sitelinks,
      });
    }
  }

  teammates.sort((a, b) => b.sitelinks - a.sitelinks);
  nonTeammates.sort((a, b) => b.sitelinks - a.sitelinks);

  return {
    qid,
    name,
    aliases: [...aliasSet],
    description,
    imageUrl,
    clubs,
    teammates: teammates.slice(0, 40),
    nonTeammates: nonTeammates.slice(0, 40),
  };
}

/** Valida se dois futebolistas já atuaram juntos em algum clube (excluindo seleções). */
export async function validateFootballerPair(playerQid: string, otherQid: string): Promise<PairValidationResult> {
  if (!QID_RE.test(playerQid) || !QID_RE.test(otherQid)) {
    throw new Error('QID inválido.');
  }
  const nowYear = new Date().getUTCFullYear();

  const query = `
SELECT ?club ?clubLabel ?s1 ?e1 ?s2 ?e2 WHERE {
  wd:${playerQid} p:P54 ?st1 .
  ?st1 ps:P54 ?club .
  wd:${otherQid} p:P54 ?st2 .
  ?st2 ps:P54 ?club .
  FILTER NOT EXISTS { ?club wdt:P31/wdt:P279* wd:Q1194951 . }
  FILTER NOT EXISTS { ?club wdt:P31/wdt:P279* wd:Q6979593 . }
  OPTIONAL { ?st1 pq:P580 ?s1 . }
  OPTIONAL { ?st1 pq:P582 ?e1 . }
  OPTIONAL { ?st2 pq:P580 ?s2 . }
  OPTIONAL { ?st2 pq:P582 ?e2 . }
  SERVICE wikibase:label { bd:serviceParam wikibase:language "pt,en". }
}`;

  const rows = await runSparql(query);
  const sharedClubs: { clubName: string; period: string }[] = [];

  for (const r of rows) {
    const s1 = parseYear(r.s1?.value);
    const e1 = parseYear(r.e1?.value);
    const s2 = parseYear(r.s2?.value);
    const e2 = parseYear(r.e2?.value);
    const clubName = r.clubLabel?.value ?? 'Clube';

    if (s1 === null || s2 === null || overlaps(s1, e1, s2, e2, nowYear)) {
      const from = s1 !== null && s2 !== null ? Math.max(s1, s2) : null;
      const to = s1 !== null && s2 !== null ? Math.min(e1 ?? nowYear, e2 ?? nowYear) : null;
      sharedClubs.push({
        clubName,
        period: from !== null && to !== null ? (from === to ? `${from}` : `${from}–${to}`) : 'datas indisponíveis',
      });
    }
  }

  return {
    playedTogether: sharedClubs.length > 0,
    sharedClubs,
  };
}
