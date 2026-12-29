import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Bungee, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { ThemeProvider } from '@/components/ThemeProvider';
import { CurrencyProvider } from '@/components/CurrencyProvider';
import { SoundProvider } from '@/components/SoundProvider';
import { ToastProvider } from '@/components/ToastProvider';
import { AuthProvider } from '@/components/AuthProvider';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/Footer';
import { ChaosEngine } from '@/components/ChaosEngine';
import { getAppBaseUrl } from '@/lib/url';

const displayFont = Bricolage_Grotesque({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['500', '600', '700', '800'],
});

const bodyFont = Inter({
  subsets: ['latin'],
  variable: '--font-sans',
  weight: ['400', '500', '600', '700'],
});

const monoFont = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  weight: ['500', '700'],
});

const logoFont = Bungee({
  subsets: ['latin'],
  variable: '--font-logo',
  weight: ['400'],
});

const appUrl = getAppBaseUrl();

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Ajeeb.lol — Life is boring. Ajeeb isn't.",
    template: '%s | Ajeeb.lol',
  },
  description:
    'Life is boring. Ajeeb isn\'t. Drop wild 7-day challenges, play Daily Ajeeb Dive, hijack the Live Billboard, or spin Surprise Me.',
  keywords: [
    'Ajeeb',
    'ajeeb.lol',
    'bounty board India',
    'weird gigs India',
    'paid challenges India',
    'fun side gigs',
    'micro tasks India',
    'sponsored challenge Reels',
    'surprise me challenges',
    'viral challenges Gen Z',
  ],
  authors: [{ name: 'Ajeeb', url: appUrl }],
  creator: 'Ajeeb',
  publisher: 'Ajeeb',
  openGraph: {
    title: "Ajeeb — India's 7-Day Chaotic Bounty Board",
    description:
      'Drop wild 7-day challenges, hijack the Live Billboard, play Daily Ajeeb Dive, or spin Surprise Me.',
    url: appUrl,
    siteName: 'Ajeeb.lol',
    locale: 'en_IN',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: "Ajeeb — India's 7-Day Chaotic Bounty Board",
    description: 'Drop wild 7-day challenges, play Daily Ajeeb Dive, hijack the Live Billboard, or spin Surprise Me.',
  },
  alternates: { canonical: '/' },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FBF8F1' },
    { media: '(prefers-color-scheme: dark)', color: '#0E0E10' },
  ],
  width: 'device-width',
  initialScale: 1,
};

const themeInitScript = `
(function() {
  try {
    var saved = localStorage.getItem('kb_theme');
    if (saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
      document.documentElement.classList.add('dark');
    }
  } catch (e) {}
})();
`;

const siteJsonLd = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      name: 'Ajeeb',
      url: appUrl,
      email: 'hello@ajeeb.lol',
      description: "India's 7-day chaotic bounty board for paid weird gigs, fun challenges, and viral Reels drops.",
    },
    {
      '@type': 'WebSite',
      name: 'Ajeeb.lol',
      url: appUrl,
      inLanguage: 'en-IN',
      potentialAction: {
        '@type': 'SearchAction',
        target: `${appUrl}/explore?q={search_term_string}`,
        'query-input': 'required name=search_term_string',
      },
    },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${displayFont.variable} ${logoFont.variable} ${bodyFont.variable} ${monoFont.variable}`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(siteJsonLd) }}
        />
      </head>
      <body className="font-sans antialiased bg-paper text-ink min-h-screen flex flex-col">
        <ThemeProvider>
          <CurrencyProvider>
            <SoundProvider>
              <AuthProvider>
                <ToastProvider>
                  <Navbar />
                  <main className="flex-1 overflow-x-clip">{children}</main>
                  <Footer />
                  <ChaosEngine />
                </ToastProvider>
              </AuthProvider>
            </SoundProvider>
          </CurrencyProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
