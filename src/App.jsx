import { useCallback, useEffect, useRef, useState } from 'react';
import { MODALITIES, MODALITY_BY_ID } from './lib/lotteries';
import { computeStats, generateGames } from './lib/lottery';
import {
  formatDateLong,
  formatMoney,
  formatPrize,
  formatStampShort,
  formatUpdatedAt,
  isoDate,
  padNumber,
} from './lib/format';
import { getInitialSnapshot, persistSnapshot, refreshSnapshot } from './lib/caixa';

const INSTALL_LABELS = {
  accepted: 'Aplicativo instalado.',
  dismissed: 'Instalação cancelada.',
};

function SparkIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path
        d="M12 1.5 14.3 9.7 22.5 12 14.3 14.3 12 22.5 9.7 14.3 1.5 12 9.7 9.7Z"
        fill="currentColor"
      />
    </svg>
  );
}

function ArrowUpRightIcon({ size = 15 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M7 17 17 7" />
      <path d="M8 7h9v9" />
    </svg>
  );
}

function RefreshIcon({ className = '' }) {
  return (
    <svg
      className={className}
      width="17"
      height="17"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M20.5 12a8.5 8.5 0 0 1-14.6 5.9" />
      <path d="M3.5 12a8.5 8.5 0 0 1 14.6-5.9" />
      <path d="M18.1 2.8v3.3h-3.3" />
      <path d="M5.9 21.2v-3.3h3.3" />
    </svg>
  );
}

function DiceIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
      <g fill="currentColor" stroke="none">
        <circle cx="8.2" cy="8.2" r="1.25" />
        <circle cx="15.8" cy="8.2" r="1.25" />
        <circle cx="12" cy="12" r="1.25" />
        <circle cx="8.2" cy="15.8" r="1.25" />
        <circle cx="15.8" cy="15.8" r="1.25" />
      </g>
    </svg>
  );
}

function InstallIcon({ size = 16 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M12 3v11" />
      <path d="m8 10 4 4 4-4" />
      <path d="M5 20h14" />
    </svg>
  );
}

function createGames(snapshot, generations) {
  const result = {};
  for (const modality of MODALITIES) {
    const generation = generations[modality.id] + 1;
    generations[modality.id] = generation;
    const { games } = generateGames(snapshot.lotteries[modality.id].draws, modality, 5);
    result[modality.id] = { generation, items: games };
  }
  return result;
}

function NextCard({ modality, next }) {
  const specialForMega = modality.id === 'megasena' && Boolean(next?.isSpecial);

  return (
    <section className="next-card" aria-labelledby={`next-title-${modality.id}`}>
      <div className="next-copy">
        <p className="eyebrow eyebrow--ink">
          {modality.name} <span aria-hidden="true">/</span> {next ? 'próximo jogo' : 'calendário'}
        </p>
        {next ? (
          <>
            <h2 id={`next-title-${modality.id}`} className="next-title">
              Concurso {next.contest}
            </h2>
            <p className="next-date">
              Sorteio em <strong>{formatDateLong(next.date)}</strong>
            </p>
            {(specialForMega || modality.id === 'virada') && (
              <div className="next-tags">
                <span className="tag">
                  {specialForMega
                    ? 'Edição especial: Mega da Virada'
                    : 'Sorteio especial de fim de ano'}
                </span>
              </div>
            )}
          </>
        ) : (
          <>
            <h2 id={`next-title-${modality.id}`} className="next-title">
              Calendário em breve
            </h2>
            <p className="next-date">A Caixa ainda não divulgou a data da próxima edição.</p>
          </>
        )}
      </div>

      <div className="next-prize">
        <p className="next-label">Prêmio estimado</p>
        <p className="next-value">{next ? formatPrize(next.estimatedPrize) : 'A definir'}</p>
        <p className="next-price">
          {modality.priceLabel}: <strong>{formatMoney(modality.price)}</strong>
          <span aria-hidden="true"> · </span>
          5 jogos: <strong>{formatMoney(modality.price * 5)}</strong>
        </p>
      </div>

      <div className="next-actions">
        <a
          className="btn btn-ink"
          href={modality.betUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Apostar no site da Caixa
          <ArrowUpRightIcon />
        </a>
        <a
          className="next-link"
          href={modality.resultsUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Regras e preços na Caixa
          <ArrowUpRightIcon size={13} />
        </a>
      </div>
    </section>
  );
}

function GamesCard({ modality, drawsCount, state, onGenerate }) {
  return (
    <section className="card games-card" aria-labelledby={`games-title-${modality.id}`}>
      <div className="card-head">
        <div>
          <p className="eyebrow eyebrow--ink">Palpite estatístico</p>
          <h2 id={`games-title-${modality.id}`} className="section-title">
            Seus 5 jogos
          </h2>
        </div>
        <button
          type="button"
          className="btn btn-accent"
          onClick={() => onGenerate(modality.id)}
        >
          <DiceIcon />
          Gerar novos jogos
        </button>
      </div>

      <p className="card-lede">
        Frequência, recência e equilíbrio de pares e soma guiam o sorteio aleatório de cada
        jogo.
      </p>

      <ol className="tickets" aria-label={`Cinco jogos gerados para ${modality.name}`}>
        {state.items.map((game, index) => (
          <li
            className="ticket"
            key={`${state.generation}-${index}`}
            style={{ '--i': index }}
          >
            <div className="ticket-stub" aria-hidden="true">
              <span className="ticket-label">Jogo</span>
              <span className="ticket-no">{padNumber(index + 1)}</span>
            </div>
            <div className="ticket-main">
              <ul className="balls" aria-label={`Dezenas do jogo ${index + 1}`}>
                {game.numbers.map((number, ballIndex) => (
                  <li
                    className="ball"
                    key={number}
                    style={{ '--j': ballIndex }}
                  >
                    {padNumber(number)}
                  </li>
                ))}
              </ul>
              <p className="ticket-meta">
                <span>Soma {game.sum}</span>
                <span aria-hidden="true">·</span>
                <span>
                  {game.evens} pares / {game.odds} ímpares
                </span>
              </p>
            </div>
          </li>
        ))}
      </ol>

      <p className="fine-print">
        Pesos calculados sobre os {drawsCount} últimos sorteios desta modalidade. Nenhum filtro
        estatístico aumenta a chance de acerto: todos os números têm a mesma probabilidade a
        cada sorteio.
      </p>
    </section>
  );
}

function StatsCard({ modality, draws }) {
  const stats = computeStats(draws, modality.maxNumber);
  const oddRange =
    modality.minOdd === modality.maxOdd
      ? modality.minOdd
      : `${modality.minOdd} a ${modality.maxOdd}`;

  return (
    <section className="card stats-card" aria-labelledby={`stats-title-${modality.id}`}>
      <div className="card-head card-head--compact">
        <div>
          <p className="eyebrow eyebrow--ink">Leitura dos dados</p>
          <h2 id={`stats-title-${modality.id}`} className="section-title">
            Raio-X dos 10
          </h2>
        </div>
      </div>

      <p className="card-lede">
        Cada casa é uma dezena; o número pequeno mostra quantas vezes ela saiu nos últimos{' '}
        {draws.length} sorteios.
      </p>

      <div className="stats-body">
        <ul
          className="heat-grid"
          aria-label={`Frequência de cada dezena nos últimos ${draws.length} sorteios`}
        >
          {stats.rows.map((row) => {
            const heat =
              row.frequency === 0
                ? 0
                : 0.18 + 0.82 * (row.frequency / stats.maxFrequency);
            const times = row.frequency === 1 ? 'vez' : 'vezes';
            return (
              <li
                key={row.number}
                className="heat-cell"
                style={{ '--heat': heat }}
                title={`Dezena ${padNumber(row.number)}: ${row.frequency} ${times}`}
              >
                <span className="heat-number" aria-hidden="true">
                  {padNumber(row.number)}
                </span>
                <span className="heat-count" aria-hidden="true">
                  {row.frequency}
                </span>
                <span className="sr-only">
                  Dezena {padNumber(row.number)}: {row.frequency} {times}
                </span>
              </li>
            );
          })}
        </ul>

        <dl className="stats-summary">
          <div className="stat">
            <dt>Mais quentes</dt>
            <dd className="hot-list">
              {stats.hot.length > 0
                ? stats.hot.map((row) => (
                    <span className="hot-chip" key={row.number}>
                      {padNumber(row.number)} <small>{row.frequency}x</small>
                    </span>
                  ))
                : 'Sem dados'}
            </dd>
          </div>
          <div className="stat">
            <dt>Ausentes nos 10</dt>
            <dd>
              {stats.absentCount === 0 ? (
                <>Todas as {modality.maxNumber} dezenas saíram</>
              ) : (
                <>
                  <strong>{stats.absentCount}</strong> de {modality.maxNumber} dezenas
                </>
              )}
            </dd>
          </div>
          <div className="stat">
            <dt>Soma média</dt>
            <dd>
              <strong>{stats.averageSum}</strong> por sorteio
            </dd>
          </div>
        </dl>
      </div>

      <p className="fine-print">
        O gerador usa essa leitura como peso e descarta combinações fora do equilíbrio de
        ímpares ({oddRange}) e de soma (entre {modality.minSum} e {modality.maxSum}).
      </p>
    </section>
  );
}

function HistoryCard({ modality, draws }) {
  return (
    <section className="card history-card" aria-labelledby={`history-title-${modality.id}`}>
      <div className="card-head">
        <div>
          <p className="eyebrow eyebrow--ink">Memória recente</p>
          <h2 id={`history-title-${modality.id}`} className="section-title">
            Últimos 10 resultados
          </h2>
        </div>
        <a
          className="text-link"
          href={modality.resultsUrl}
          target="_blank"
          rel="noopener noreferrer"
        >
          Conferir na Caixa
          <ArrowUpRightIcon size={14} />
        </a>
      </div>

      <ol className="history-list">
        {draws.map((draw, index) => {
          const isLatest = index === 0;
          const status = draw.accumulated
            ? 'Acumulou'
            : `${draw.winners} ${draw.winners === 1 ? 'ganhador' : 'ganhadores'}`;

          return (
            <li
              className="history-item"
              key={draw.contest}
              data-latest={isLatest ? '' : undefined}
            >
              <div className="history-top">
                <div className="history-id">
                  {isLatest && <span className="latest-chip">Último</span>}
                  <span className="history-contest">Concurso {draw.contest}</span>
                  <time className="history-date" dateTime={isoDate(draw.date)}>
                    {draw.date}
                  </time>
                </div>
                <span
                  className="status-badge"
                  data-accumulated={draw.accumulated ? '' : undefined}
                >
                  {status}
                </span>
              </div>
              <ul
                className="balls balls--history"
                aria-label={`Dezenas do concurso ${draw.contest}`}
              >
                {draw.numbers.map((number) => (
                  <li className="ball" key={number}>
                    {padNumber(number)}
                  </li>
                ))}
              </ul>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function App() {
  const [data, setData] = useState(getInitialSnapshot);
  const dataRef = useRef(data);
  dataRef.current = data;

  const [active, setActive] = useState(MODALITIES[0].id);
  const generationRef = useRef({ megasena: 1, lotofacil: 1, virada: 1 });
  const [generated, setGenerated] = useState(() =>
    createGames(dataRef.current, { megasena: 0, lotofacil: 0, virada: 0 }),
  );
  const [refreshing, setRefreshing] = useState(false);
  const busyRef = useRef(false);
  const checkedRef = useRef(false);
  const [notice, setNotice] = useState(null);
  const [stale, setStale] = useState(false);
  const [announcement, setAnnouncement] = useState('');
  const [installPrompt, setInstallPrompt] = useState(null);

  const tabRefs = useRef([]);
  const activeIndex = MODALITIES.findIndex((modality) => modality.id === active);

  const handleGenerate = useCallback((id) => {
    const modality = MODALITY_BY_ID[id];
    const generation = generationRef.current[id] + 1;
    generationRef.current[id] = generation;
    const { games } = generateGames(dataRef.current.lotteries[id].draws, modality, 5);
    setGenerated((previous) => ({ ...previous, [id]: { generation, items: games } }));
    setAnnouncement(
      generation % 2 === 0
        ? `Palpites atualizados para ${modality.name}: 5 jogos.`
        : `Novos 5 jogos gerados para ${modality.name}.`,
    );
  }, []);

  const refresh = useCallback(async ({ silent = false } = {}) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setRefreshing(true);
    if (!silent) setNotice(null);

    try {
      const previous = dataRef.current;
      const fresh = await refreshSnapshot(previous);
      const changed = JSON.stringify(fresh.lotteries) !== JSON.stringify(previous.lotteries);

      dataRef.current = fresh;
      setData(fresh);
      setStale(false);
      persistSnapshot(fresh);
      if (changed) setGenerated(createGames(fresh, generationRef.current));

      if (!silent) {
        setNotice({
          type: 'ok',
          text: changed
            ? 'Novos resultados oficiais carregados. Os 5 jogos de cada modalidade foram recalculados.'
            : 'Tudo conferido: os resultados oficiais já estavam atualizados.',
        });
        setAnnouncement(
          changed
            ? 'Resultados atualizados e jogos recalculados.'
            : 'Os resultados oficiais já estavam atualizados.',
        );
      } else if (changed) {
        setAnnouncement('Novos resultados oficiais carregados. Jogos atualizados.');
      }
    } catch (error) {
      console.warn('Não foi possível falar com a Caixa agora.', error);
      setStale(true);
      setNotice({
        type: 'offline',
        text: `Não foi possível falar com a Caixa agora. Exibindo a última base oficial, de ${formatUpdatedAt(
          dataRef.current.updatedAt,
        )}.`,
      });
      setAnnouncement('Não foi possível atualizar os resultados. Exibindo os dados salvos.');
    } finally {
      busyRef.current = false;
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (checkedRef.current) return;
    checkedRef.current = true;
    refresh({ silent: true });
  }, [refresh]);

  useEffect(() => {
    tabRefs.current[activeIndex]?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [activeIndex]);

  useEffect(() => {
    const handleBeforeInstall = (event) => {
      event.preventDefault();
      setInstallPrompt(event);
    };
    const handleInstalled = () => {
      setInstallPrompt(null);
      setAnnouncement('Aplicativo instalado.');
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstall = async () => {
    const prompt = installPrompt;
    if (!prompt) return;
    setInstallPrompt(null);
    prompt.prompt();
    try {
      const choice = await prompt.userChoice;
      if (choice?.outcome && INSTALL_LABELS[choice.outcome]) {
        setAnnouncement(INSTALL_LABELS[choice.outcome]);
      }
    } catch {
      setAnnouncement('Não foi possível abrir a instalação. Use o menu do navegador.');
    }
  };

  const handleTabKeyDown = (event, index) => {
    let targetIndex = null;
    if (event.key === 'ArrowRight') targetIndex = (index + 1) % MODALITIES.length;
    else if (event.key === 'ArrowLeft') {
      targetIndex = (index - 1 + MODALITIES.length) % MODALITIES.length;
    } else if (event.key === 'Home') targetIndex = 0;
    else if (event.key === 'End') targetIndex = MODALITIES.length - 1;
    if (targetIndex === null) return;

    event.preventDefault();
    setActive(MODALITIES[targetIndex].id);
    tabRefs.current[targetIndex]?.focus();
  };

  return (
    <div className="site">
      <a className="skip-link" href="#titulo-principal">
        Pular para o conteúdo
      </a>
      <div className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>

      <header className="site-header">
        <div className="wrap header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">
              <SparkIcon size={22} />
            </span>
            <span className="brand-copy">
              <span className="brand-name">Atlas</span>{' '}
              <span className="brand-sub">Lotérica</span>
            </span>
          </div>

          <div className="header-actions">
            <span
              className="source-pill"
              data-offline={stale ? '' : undefined}
              title={`Fonte: API oficial da Caixa. Última sincronização: ${formatUpdatedAt(
                data.updatedAt,
              )}`}
            >
              <span className="source-dot" aria-hidden="true" />
              <span className="source-label">Caixa</span>
              <span className="source-date">{formatStampShort(data.updatedAt)}</span>
            </span>

            {installPrompt && (
              <button
                type="button"
                className="btn-ghost"
                onClick={handleInstall}
                aria-label="Instalar aplicativo"
              >
                <InstallIcon />
                <span className="btn-label">Instalar</span>
              </button>
            )}

            <button
              type="button"
              className="btn-ghost btn-refresh"
              onClick={() => refresh()}
              aria-label={
                refreshing
                  ? 'Atualizando resultados oficiais'
                  : 'Atualizar resultados oficiais'
              }
              aria-busy={refreshing}
              aria-disabled={refreshing}
            >
              <RefreshIcon className={refreshing ? 'icon spin' : 'icon'} />
              <span className="btn-label">{refreshing ? 'Atualizando…' : 'Atualizar'}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="main">
        <div className="wrap">
          <section className="hero" aria-labelledby="titulo-principal">
            <div className="hero-main">
              <p className="hero-kicker">
                <SparkIcon size={13} />
                <span>Resultados oficiais da Caixa</span>
                <span className="hero-sep" aria-hidden="true">
                  ·
                </span>
                <span>5 jogos por modalidade</span>
              </p>
              <h1 id="titulo-principal" tabIndex={-1}>
                O histórico na mão.
                <span className="hero-line">
                  A <em>sorte</em> no volante.
                </span>
              </h1>
            </div>
            <p className="hero-note">
              A gente lê os últimos 10 sorteios de cada modalidade, mede o que mais saiu e
              distribui o palpite. <strong>Sem promessa de acerto:</strong> loteria é sorte.
            </p>
          </section>

          {notice && (
            <div className={`notice notice--${notice.type}`}>
              <span className="notice-mark" aria-hidden="true">
                {notice.type === 'offline' ? '!' : '✓'}
              </span>
              <p>{notice.text}</p>
              <button
                type="button"
                className="notice-close"
                onClick={() => setNotice(null)}
                aria-label="Fechar aviso"
              >
                <span aria-hidden="true">×</span>
              </button>
            </div>
          )}

          <div className="tablist" role="tablist" aria-label="Modalidades de loteria">
            {MODALITIES.map((modality, index) => (
              <button
                key={modality.id}
                ref={(node) => {
                  tabRefs.current[index] = node;
                }}
                type="button"
                role="tab"
                id={`tab-${modality.id}`}
                className="tab"
                aria-selected={active === modality.id}
                tabIndex={active === modality.id ? 0 : -1}
                style={{ '--accent': `var(${modality.accentVar})` }}
                onClick={() => setActive(modality.id)}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                <span className="tab-dot" aria-hidden="true" />
                <span>{modality.name}</span>
              </button>
            ))}
          </div>

          {MODALITIES.map((modality) => {
            const isActive = active === modality.id;
            const { draws, next } = data.lotteries[modality.id];

            return (
              <section
                key={modality.id}
                id={`panel-${modality.id}`}
                role="tabpanel"
                aria-labelledby={`tab-${modality.id}`}
                className={`panel picks-${modality.picks}`}
                style={{ '--accent': `var(${modality.accentVar})` }}
                hidden={!isActive}
              >
                <div className="panel-inner">
                  <NextCard modality={modality} next={next} />
                  <div className="workspace">
                    <GamesCard
                      modality={modality}
                      drawsCount={draws.length}
                      state={generated[modality.id]}
                      onGenerate={handleGenerate}
                    />
                    <StatsCard modality={modality} draws={draws} />
                  </div>
                  <HistoryCard modality={modality} draws={draws} />
                </div>
              </section>
            );
          })}
        </div>
      </main>

      <footer className="site-footer">
        <div className="wrap footer-inner">
          <div className="footer-brand-block">
            <p className="footer-brand">
              Atlas <span>Lotérica</span>
            </p>
            <p className="footer-text">
              Projeto independente, sem vínculo com a Caixa Econômica Federal. Dados públicos
              da API oficial das Loterias Caixa.
            </p>
          </div>
          <div className="footer-notes">
            <p className="footer-warning">
              <strong>18+</strong> Jogue com responsabilidade. Loteria é sorte: nenhuma
              estatística aumenta a chance de acerto.
            </p>
            <p className="footer-links">
              <a
                href="https://loterias.caixa.gov.br/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Portal Loterias Caixa <ArrowUpRightIcon size={12} />
              </a>
              <span aria-hidden="true">·</span>
              <a
                href="https://www.loteriasonline.caixa.gov.br/silce-web/#/home"
                target="_blank"
                rel="noopener noreferrer"
              >
                Loterias Online Caixa <ArrowUpRightIcon size={12} />
              </a>
            </p>
            <p className="footer-stamp">
              Última sincronização: {formatUpdatedAt(data.updatedAt)}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
