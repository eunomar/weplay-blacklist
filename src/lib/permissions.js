export const PERMISSIONS = [
  {
    key: 'blacklist.view',
    label: 'Ver blacklist',
    group: 'Blacklist',
    description: 'Consultar IDs, detalhes e estatísticas.',
  },
  {
    key: 'blacklist.create',
    label: 'Adicionar IDs',
    group: 'Blacklist',
    description: 'Cadastrar novos registros.',
  },
  {
    key: 'blacklist.edit',
    label: 'Editar registros',
    group: 'Blacklist',
    description: 'Alterar motivo, categoria, gravidade e evidências.',
  },
  {
    key: 'blacklist.delete',
    label: 'Excluir registros',
    group: 'Blacklist',
    description: 'Remover registros da blacklist.',
  },
  {
    key: 'logs.view',
    label: 'Ver logs',
    group: 'Auditoria',
    description: 'Acessar o histórico de alterações.',
  },
  {
    key: 'sync.view',
    label: 'Ver SyncWePlay',
    group: 'SyncWePlay',
    description: 'Acompanhar sincronizações e resultados.',
  },
  {
    key: 'sync.run',
    label: 'Executar SyncWePlay',
    group: 'SyncWePlay',
    description: 'Iniciar e cancelar sincronizações.',
  },
];

export const PERMISSION_KEYS = new Set(PERMISSIONS.map((permission) => permission.key));
export const ALL_PERMISSIONS = PERMISSIONS.map((permission) => permission.key);

export function sanitizePermissions(input) {
  if (!Array.isArray(input)) return [];

  const permissions = new Set(input.filter((item) => PERMISSION_KEYS.has(item)));

  if (
    permissions.has('blacklist.create') ||
    permissions.has('blacklist.edit') ||
    permissions.has('blacklist.delete')
  ) {
    permissions.add('blacklist.view');
  }

  if (permissions.has('sync.run')) {
    permissions.add('sync.view');
  }

  return [...permissions];
}

export function hasPermission(user, permission) {
  if (user?.role === 'owner') return true;
  return Boolean(user?.permissions?.includes(permission));
}

export function isOwner(user) {
  return user?.role === 'owner';
}
