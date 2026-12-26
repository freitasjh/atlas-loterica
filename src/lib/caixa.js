import bundled from '../data/snapshot.json';

export const API_BASE = 'https://servicebus2.caixa.gov.br/portaldeloterias/api';
const STORAGE_KEY = 'atlas-loterica:snapshot:v1';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const isNewYearDate = (date = '') => /^(31\/12|01\/01)\//.test(date);

function toDraw(json) {
  const topPrize = json.listaRateioPremio?.[0];
  return {
    contest: json.numero,
    date: json.dataApuracao,
    numbers: [...json.listaDezenas].map(Number).sort((a, b) => a - b),
    accumulated: Boolean(json.acumulado),
    winners: topPrize?.numeroDeGanhadores ?? 0,
    prize: topPrize?.valorPremio ?? 0,
  };
}

function toLatest(json) {
  const hasNext = Boolean(json.numeroConcursoProximo && json.dataProximoConcurso);
  const draw = {
    ...toDraw(json),
    ...(hasNext
      ? {
          nextContest: json.numeroConcursoProximo,
          nextDate: json.dataProximoConcurso,
          estimatedNext: json.valorEstimadoProximoConcurso ?? 0,
        }
      : {}),
  };
  const next = hasNext
    ? {
        contest: json.numeroConcursoProximo,
        date: json.dataProximoConcurso,
        estimatedPrize: json.valorEstimadoProximoConcurso ?? 0,
        isSpecial: isNewYearDate(json.dataProximoConcurso),
      }
    : null;

  return { draw, next };
}

async function request(path, attempt = 0) {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new Error('Sem conexão');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10000);
  let response;

  try {
    response = await fetch(`${API_BASE}/${path}`, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
  } catch (error) {
    clearTimeout(timer);
    if (attempt < 2) {
      await wait(700 * (attempt + 1));
      return request(path, attempt + 1);
    }
    throw error;
  }

  clearTimeout(timer);

  // A API da Caixa responde 429 a rajadas; recua e tenta de novo.
  if ((response.status === 429 || response.status >= 500) && attempt < 3) {
    await wait(800 * (attempt + 1));
    return request(path, attempt + 1);
  }
  if (!response.ok) throw new Error(`Caixa ${path}: HTTP ${response.status}`);
  return response.json();
}

async function fetchRecent(kind, latestContest, count) {
  const draws = [];
  for (let offset = 1; offset < count; offset += 1) {
    const json = await request(`${kind}/${latestContest - offset}`);
    draws.push(toDraw(json));
    if (offset < count - 1) await wait(160);
  }
  return draws;
}

async function mergeRegular(kind, latest, previous) {
  if (previous?.draws?.[0]?.contest === latest.draw.contest) {
    return {
      draws: previous.draws.map((draw, index) => (index === 0 ? { ...draw, ...latest.draw } : draw)),
      next: latest.next,
    };
  }
  const earlier = await fetchRecent(kind, latest.draw.contest, 10);
  return { draws: [latest.draw, ...earlier], next: latest.next };
}

function isUsableSnapshot(snapshot) {
  return (
    snapshot &&
    typeof snapshot.updatedAt === 'string' &&
    ['megasena', 'lotofacil', 'virada'].every(
      (id) =>
        Array.isArray(snapshot.lotteries?.[id]?.draws) &&
        snapshot.lotteries[id].draws.length > 0 &&
        Array.isArray(snapshot.lotteries[id].draws[0]?.numbers),
    )
  );
}

export function getInitialSnapshot() {
  try {
    if (typeof localStorage !== 'undefined') {
      const cached = localStorage.getItem(STORAGE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (
          isUsableSnapshot(parsed) &&
          Date.parse(parsed.updatedAt) >= Date.parse(bundled.updatedAt)
        ) {
          return parsed;
        }
      }
    }
  } catch {
    // Snapshot embutido cobre localStorage indisponível ou corrompido.
  }
  return bundled;
}

export function persistSnapshot(snapshot) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Modo privado ou cota cheia: o snapshot embutido segue valendo.
  }
}

export async function refreshSnapshot(current) {
  const megaJson = await request('megasena');
  await wait(200);
  const lotoJson = await request('lotofacil');
  const megaLatest = toLatest(megaJson);
  const lotoLatest = toLatest(lotoJson);

  const megasena = await mergeRegular('megasena', megaLatest, current.lotteries.megasena);
  const lotofacil = await mergeRegular('lotofacil', lotoLatest, current.lotteries.lotofacil);

  let viradaDraws = [...current.lotteries.virada.draws];
  if (
    isNewYearDate(megaLatest.draw.date) &&
    !viradaDraws.some((draw) => draw.contest === megaLatest.draw.contest)
  ) {
    viradaDraws = [megaLatest.draw, ...viradaDraws]
      .sort((a, b) => b.contest - a.contest)
      .slice(0, 10);
  }

  // ponytail: ao vivo detectamos só a Virada mais recente; se o app ficar anos sem abrir, rode `npm run data:update`.
  const virada = {
    draws: viradaDraws,
    next: megaLatest.next?.isSpecial ? megaLatest.next : null,
  };

  return {
    ...current,
    updatedAt: new Date().toISOString(),
    source: API_BASE,
    lotteries: { megasena, lotofacil, virada },
  };
}
