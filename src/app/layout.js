import './globals.css';

export const metadata = {
  title: {
    default: 'WePlay Blacklist — Consulte antes de jogar',
    template: '%s · WePlay Blacklist',
  },
  description:
    'Consulte o ID de um jogador da WePlay e verifique se existe registro ativo de cheat, golpe, abuso ou conduta tóxica na blacklist comunitária.',
  applicationName: 'WePlay Blacklist',
  keywords: ['WePlay', 'blacklist', 'cheat', 'golpe', 'moderação', 'consulta de jogador'],
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'WePlay Blacklist — Consulte antes de jogar',
    description:
      'Verifique a reputação de um jogador da WePlay antes da próxima partida. Consulta gratuita por ID.',
    type: 'website',
    locale: 'pt_BR',
    siteName: 'WePlay Blacklist',
  },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#08090c',
};

export default function RootLayout({ children }) {
  return (
    <html lang="pt-BR">
      <body>{children}</body>
    </html>
  );
}
