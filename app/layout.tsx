import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'DREAM TELECOM — POS & Gestion Boutique | Douala',
  description:
    'Système complet de Point de Vente, Stock par Numéro de Série/IMEI, Crédits, Garantie SAV et Caisse pour DREAM TELECOM, Ancien Troisième, Douala, Cameroun.',
  openGraph: {
    title: 'DREAM TELECOM — POS & Gestion Boutique',
    description:
      'Gestion commerciale complète pour équipements électroniques et électroménagers à Douala, Cameroun.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'DREAM TELECOM — POS & Gestion Boutique',
    description:
      'Point de Vente, Stock IMEI, Crédits, SAV et Caisse pour DREAM TELECOM Douala.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body
        suppressHydrationWarning
        className="font-sans bg-slate-50 text-slate-900 antialiased selection:bg-emerald-100 selection:text-emerald-900"
      >
        {children}
      </body>
    </html>
  );
}
