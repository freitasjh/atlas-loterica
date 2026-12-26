const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEKDAYS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];

const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const compactDecimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 });

export const padNumber = (value) => String(value).padStart(2, '0');

function parseBrDate(date) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(date ?? '');
  if (!match) return null;
  return new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]), 12);
}

export function isoDate(date) {
  const parsed = parseBrDate(date);
  if (!parsed) return '';
  return `${parsed.getFullYear()}-${padNumber(parsed.getMonth() + 1)}-${padNumber(parsed.getDate())}`;
}

export function formatDateLong(date) {
  const parsed = parseBrDate(date);
  if (!parsed) return date ?? '—';
  return `${WEEKDAYS[parsed.getDay()]}, ${padNumber(parsed.getDate())} ${MONTHS[parsed.getMonth()]} ${parsed.getFullYear()}`;
}

export function formatMoney(value) {
  return brl.format(Number(value) || 0);
}

export function formatPrize(value) {
  if (!Number.isFinite(value) || value <= 0) return '—';
  // Em português, "1,5 bilhão" fica no singular; "2 bilhões" no plural.
  const compact = (amount) => {
    const shown = compactDecimal.format(amount);
    return { shown, singular: Number(shown.replace(',', '.')) < 2 };
  };
  if (value >= 1e9) {
    const { shown, singular } = compact(value / 1e9);
    return `R$ ${shown} ${singular ? 'bilhão' : 'bilhões'}`;
  }
  if (value >= 1e6) {
    const { shown, singular } = compact(value / 1e6);
    return `R$ ${shown} ${singular ? 'milhão' : 'milhões'}`;
  }
  return formatMoney(value);
}

export function formatUpdatedAt(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleDateString('pt-BR')} às ${date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function formatStampShort(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' })} · ${date.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}
