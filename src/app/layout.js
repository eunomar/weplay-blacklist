import './globals.css';

export const metadata = {
  title: {
    default: 'WePlay Blacklist - consulte antes de recrutar',
    template: '%s · WePlay Blacklist',
  },
  description:
    'Consulte o ID de um jogador da WePlay e verifique se existe registro ativo de golpe, roubo, abuso ou conduta tóxica na blacklist comunitária.',
  applicationName: 'WePlay Blacklist',
  keywords: ['WePlay', 'blacklist', 'golpe', 'roubo', 'moderação', 'consulta de jogador'],
  robots: {
    index: true,
    follow: true,
  },
  openGraph: {
    title: 'WePlay Blacklist - consulte antes de recrutar',
    description:
      'Verifique a reputação de um jogador da WePlay antes do próximo recrutamento. Consulta gratuita por ID.',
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
