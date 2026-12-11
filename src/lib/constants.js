export const CATEGORIES = [
  {
    value: 'theft',
    label: 'Roubo / tentativa',
    short: 'Roubo',
    description: 'Roubo de conta, itens ou tentativa de tomar vantagem indevida.',
  },
  {
    value: 'scam',
    label: 'Golpe / Fraude',
    short: 'Golpe',
    description: 'Roubo de conta, recarga falsa, golpes em negociações ou prêmios.',
  },
  {
    value: 'abuse',
    label: 'Abuso / Assédio',
    short: 'Abuso',
    description: 'Assédio, ameaças, exposição de terceiros ou conteúdo ilegal.',
  },
  {
    value: 'toxic',
    label: 'Conduta tóxica',
    short: 'Tóxico',
    description: 'Ofensas graves, discriminação e sabotagem recorrente de partidas.',
  },
  {
    value: 'other',
    label: 'Outro',
    short: 'Outro',
    description: 'Casos que não se encaixam nas categorias acima.',
  },
];

export const SEVERITIES = [
  { value: 'low', label: 'Baixa', description: 'Risco pontual, com histórico limitado.' },
  { value: 'medium', label: 'Média', description: 'Reincidência ou impacto moderado.' },
  { value: 'high', label: 'Alta', description: 'Risco relevante para a comunidade.' },
  {
    value: 'critical',
    label: 'Crítica',
    description: 'Fraude, hack ou ameaça grave. Remoção imediata.',
  },
];

export const CATEGORY_MAP = {
  ...Object.fromEntries(CATEGORIES.map((item) => [item.value, item])),
  // Compatibilidade com registros antigos criados antes da troca da categoria.
  cheat: {
    value: 'cheat',
    label: 'Roubo / tentativa',
    short: 'Roubo',
    description: 'Roubo de conta, itens ou tentativa de tomar vantagem indevida.',
  },
};
export const SEVERITY_MAP = Object.fromEntries(SEVERITIES.map((item) => [item.value, item]));
export const CATEGORY_VALUES = new Set(CATEGORIES.map((item) => item.value));
export const SEVERITY_VALUES = new Set(SEVERITIES.map((item) => item.value));

export const SEVERITY_ORDER = { low: 1, medium: 2, high: 3, critical: 4 };

export function categoryLabel(value) {
  return CATEGORY_MAP[value]?.label ?? 'Outro';
}

export function severityLabel(value) {
  return SEVERITY_MAP[value]?.label ?? 'Média';
}
