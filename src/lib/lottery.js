// Estatística e geração dos jogos. Tudo aqui é puro e testável no Node.

export function getGameMetrics(numbers) {
  let sum = 0;
  let evens = 0;
  for (const number of numbers) {
    sum += number;
    if (number % 2 === 0) evens += 1;
  }
  return { sum, evens, odds: numbers.length - evens };
}

export function computeStats(draws, maxNumber) {
  const frequency = Array(maxNumber + 1).fill(0);
  const lastSeen = Array(maxNumber + 1).fill(null);
  let sum = 0;

  draws.forEach((draw, index) => {
    for (const number of draw.numbers) {
      if (!Number.isInteger(number) || number < 1 || number > maxNumber) continue;
      frequency[number] += 1;
      // `draws` chega do mais recente para o mais antigo.
      if (lastSeen[number] === null) lastSeen[number] = index;
    }
    sum += draw.numbers.reduce((total, number) => total + number, 0);
  });

  const rows = Array.from({ length: maxNumber }, (_, index) => {
    const number = index + 1;
    return { number, frequency: frequency[number], lastSeen: lastSeen[number] };
  });

  const maxFrequency = Math.max(1, ...rows.map((row) => row.frequency));
  const hot = [...rows]
    .filter((row) => row.frequency > 0)
    .sort(
      (a, b) =>
        b.frequency - a.frequency ||
        (a.lastSeen ?? Infinity) - (b.lastSeen ?? Infinity) ||
        a.number - b.number,
    )
    .slice(0, 3);
  const absentCount = rows.filter((row) => row.frequency === 0).length;

  // Peso misto: frequência nos 10 sorteios + recência + bônus para ausentes.
  const weights = rows.map((row) => {
    const recency = row.lastSeen === null ? 1 : 1 - row.lastSeen / Math.max(draws.length, 1);
    return {
      number: row.number,
      weight: 1 + row.frequency * 0.65 + recency * (row.lastSeen === null ? 0.55 : 0.35),
    };
  });

  return {
    rows,
    frequency,
    lastSeen,
    maxFrequency,
    hot,
    absentCount,
    averageSum: draws.length > 0 ? Math.round(sum / draws.length) : 0,
    weights,
  };
}

// Sorteio ponderado sem reposição (chaves de Efraimidis-Spirakis).
export function weightedSample(weights, count) {
  return weights
    .map(({ number, weight }) => ({
      number,
      key: Math.pow(Math.random(), 1 / weight),
    }))
    .sort((a, b) => b.key - a.key || a.number - b.number)
    .slice(0, Math.min(count, weights.length))
    .map((item) => item.number)
    .sort((a, b) => a - b);
}

export function generateGames(draws, config, count = 5) {
  if (config.picks > config.maxNumber) {
    throw new Error('Quantidade de dezenas maior que o universo da modalidade.');
  }

  const stats = computeStats(draws, config.maxNumber);
  const games = [];
  const used = new Set();

  const isBalanced = (metrics) =>
    metrics.odds >= config.minOdd &&
    metrics.odds <= config.maxOdd &&
    metrics.sum >= config.minSum &&
    metrics.sum <= config.maxSum;

  for (let index = 0; index < count; index += 1) {
    let chosen = null;

    for (let attempt = 0; attempt < 1200 && !chosen; attempt += 1) {
      const numbers = weightedSample(stats.weights, config.picks);
      const key = numbers.join('-');
      if (used.has(key)) continue;
      const metrics = getGameMetrics(numbers);
      if (!isBalanced(metrics)) continue;
      chosen = { ...metrics, numbers, key };
    }

    // Se as regras não fecharem, mantém o sorteio ponderado sem repetir jogo.
    for (let attempt = 0; attempt < 1200 && !chosen; attempt += 1) {
      const numbers = weightedSample(stats.weights, config.picks);
      const key = numbers.join('-');
      if (used.has(key)) continue;
      chosen = { ...getGameMetrics(numbers), numbers, key };
    }

    if (!chosen) throw new Error('Não foi possível gerar jogos únicos.');

    used.add(chosen.key);
    games.push({
      numbers: chosen.numbers,
      sum: chosen.sum,
      evens: chosen.evens,
      odds: chosen.odds,
    });
  }

  return { games, stats };
}
