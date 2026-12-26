import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { computeStats, generateGames, getGameMetrics, weightedSample } from '../src/lib/lottery.js';
import { MODALITIES } from '../src/lib/lotteries.js';
import { formatDateLong, formatPrize, isoDate } from '../src/lib/format.js';

const snapshot = JSON.parse(
  readFileSync(new URL('../src/data/snapshot.json', import.meta.url), 'utf8'),
);

test('snapshot embarcado tem 10 resultados válidos por modalidade', () => {
  for (const modality of MODALITIES) {
    const { draws } = snapshot.lotteries[modality.id];
    assert.equal(draws.length, 10, `${modality.name}: 10 resultados`);
    assert.match(draws[0].date, /^\d{2}\/\d{2}\/\d{4}$/);
    for (const draw of draws) {
      assert.equal(draw.numbers.length, modality.picks);
      assert.deepEqual(draw.numbers, [...new Set(draw.numbers)].sort((a, b) => a - b));
      assert.ok(
        draw.numbers.every((n) => n >= modality.minNumber && n <= modality.maxNumber),
        `${modality.name} concurso ${draw.contest} fora do intervalo`,
      );
    }
  }
  assert.ok(snapshot.lotteries.megasena.next);
  assert.ok(snapshot.lotteries.lotofacil.next);
});

test('computeStats conta frequência e ausentes corretamente', () => {
  const modality = MODALITIES[1];
  const draws = snapshot.lotteries.lotofacil.draws;
  const stats = computeStats(draws, modality.maxNumber);

  const total = stats.frequency.reduce((sum, count) => sum + count, 0);
  assert.equal(total, draws.length * modality.picks);
  assert.equal(stats.absentCount, stats.frequency.slice(1).filter((count) => count === 0).length);
  assert.equal(stats.hot.length, 3);
  assert.equal(stats.hot[0].frequency, stats.maxFrequency);
  assert.ok(stats.weights.every(({ weight }) => weight > 0));

  const expectedAverage = Math.round(
    draws.reduce((sum, draw) => sum + getGameMetrics(draw.numbers).sum, 0) / draws.length,
  );
  assert.equal(stats.averageSum, expectedAverage);
});

test('weightedSample favorece o maior peso e respeita a quantidade', () => {
  const originalRandom = Math.random;
  Math.random = () => 0.5;
  try {
    const weights = [
      { number: 1, weight: 1 },
      { number: 2, weight: 3 },
      { number: 3, weight: 1 },
    ];
    assert.deepEqual(weightedSample(weights, 1), [2]);
    assert.deepEqual(weightedSample(weights, 2), [1, 2]);
  } finally {
    Math.random = originalRandom;
  }
});

test('generateGames entrega 5 jogos únicos e equilibrados por modalidade', () => {
  for (const modality of MODALITIES) {
    const draws = snapshot.lotteries[modality.id].draws;

    for (let round = 0; round < 5; round += 1) {
      const { games } = generateGames(draws, modality, 5);
      assert.equal(games.length, 5);
      assert.equal(new Set(games.map((game) => game.numbers.join('-'))).size, 5, 'jogos únicos');

      for (const game of games) {
        assert.equal(game.numbers.length, modality.picks);
        assert.ok(game.numbers.every((n) => n >= modality.minNumber && n <= modality.maxNumber));
        assert.equal(new Set(game.numbers).size, modality.picks);
        assert.ok(game.odds >= modality.minOdd && game.odds <= modality.maxOdd, 'ímpares equilibrados');
        assert.ok(game.sum >= modality.minSum && game.sum <= modality.maxSum, 'soma na faixa');

        const metrics = getGameMetrics(game.numbers);
        assert.deepEqual({ sum: game.sum, evens: game.evens, odds: game.odds }, metrics);
      }
    }
  }
});

test('formatadores lidam com prêmio, data e ISO', () => {
  assert.equal(formatPrize(1_000_000_000), 'R$ 1 bilhão');
  assert.equal(formatPrize(1_500_000_000), 'R$ 1,5 bilhão');
  assert.equal(formatPrize(2_000_000), 'R$ 2 milhões');
  assert.equal(formatPrize(0), '—');
  assert.equal(formatDateLong('01/01/2027'), 'sex, 01 jan 2027');
  assert.equal(formatDateLong('31/12/2026'), 'qui, 31 dez 2026');
  assert.equal(isoDate('15/12/2026'), '2026-12-15');
});
