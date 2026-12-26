// Atualiza o snapshot embarcado com os dados oficiais da Caixa.
// Uso: npm run data:update
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://servicebus2.caixa.gov.br/portaldeloterias/api';
const OUT = resolve(dirname(fileURLToPath(import.meta.url)), '../src/data/snapshot.json');

// Concursos oficiais da Mega da Virada (indicadorConcursoEspecial 2 / virada de ano).
const VIRADA_CONTESTS = [2955, 2810, 2670, 2550, 2440, 2330, 2220, 2110, 2000, 1890];

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function get(path, attempt = 0) {
  const res = await fetch(`${API}/${path}`, {
    headers: { 'User-Agent': 'AtlasLoterica/1.0 (+snapshot)' },
  });
  if ((res.status === 429 || res.status >= 500) && attempt < 6) {
    await wait(900 * (attempt + 1));
    return get(path, attempt + 1);
  }
  if (!res.ok) throw new Error(`Caixa ${path}: HTTP ${res.status}`);
  return res.json();
}

// A API da Caixa responde 429 a rajadas. Buscas sequenciais com pausa curta.
async function mapSeq(items, fn) {
  const out = [];
  for (const item of items) {
    out.push(await fn(item));
    await wait(250);
  }
  return out;
}

const isNewYear = (date = '') => /^(31\/12|01\/01)\//.test(date);

function mapDraw(j) {
  const top = j.listaRateioPremio?.[0];
  return {
    contest: j.numero,
    date: j.dataApuracao,
    numbers: j.listaDezenas.map(Number).sort((a, b) => a - b),
    accumulated: Boolean(j.acumulado),
    winners: top?.numeroDeGanhadores ?? 0,
    prize: top?.valorPremio ?? 0,
  };
}

function mapLatest(j) {
  const { nextContest, nextDate, estimatedNext, ...draw } = mapDraw(j);
  return {
    draw: {
      ...draw,
      nextContest: j.numeroConcursoProximo,
      nextDate: j.dataProximoConcurso,
      estimatedNext: j.valorEstimadoProximoConcurso,
    },
    next: {
      contest: j.numeroConcursoProximo,
      date: j.dataProximoConcurso,
      estimatedPrize: j.valorEstimadoProximoConcurso ?? 0,
      isSpecial: isNewYear(j.dataProximoConcurso),
    },
  };
}

async function history(path, latestContest, count = 10) {
  const contests = Array.from({ length: count }, (_, i) => latestContest - i);
  const results = await mapSeq(contests, (c) => get(`${path}/${c}`));
  return results.map(mapDraw);
}

async function main() {
  const megaLatest = await get('megasena');
  const lotoLatest = await get('lotofacil');
  const mega = mapLatest(megaLatest);
  const loto = mapLatest(lotoLatest);

  const megaDraws = await history('megasena', megaLatest.numero);
  const lotoDraws = await history('lotofacil', lotoLatest.numero);
  const viradaDraws = await mapSeq(VIRADA_CONTESTS, (c) => get(`megasena/${c}`)).then((r) =>
    r.map(mapDraw),
  );

  // Se o último sorteio já for uma edição da Virada, entra no histórico.
  if (isNewYear(megaLatest.dataApuracao) && megaLatest.indicadorConcursoEspecial === 2) {
    viradaDraws.unshift(mega.draw);
  }
  viradaDraws.sort((a, b) => b.contest - a.contest);

  const snapshot = {
    updatedAt: new Date().toISOString(),
    source: API,
    lotteries: {
      megasena: {
        draws: [mega.draw, ...megaDraws.slice(1)],
        next: mega.next,
      },
      lotofacil: {
        draws: [loto.draw, ...lotoDraws.slice(1)],
        next: loto.next,
      },
      virada: {
        draws: viradaDraws.slice(0, 10),
        next: mega.next?.isSpecial ? mega.next : null,
      },
    },
  };

  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, `${JSON.stringify(snapshot, null, 2)}\n`);
  console.log(`Snapshot salvo em ${OUT}`);
  console.log(`Mega-Sena: ${mega.draw.contest} | próximo ${mega.next?.contest} em ${mega.next?.date}`);
  console.log(`Lotofácil: ${loto.draw.contest} | próximo ${loto.next?.contest} em ${loto.next?.date}`);
  console.log(`Mega da Virada: ${viradaDraws.length} edições | próximo ${snapshot.lotteries.virada.next?.contest ?? 'não divulgado'}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
