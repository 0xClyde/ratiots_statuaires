import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "Extraction Ratios Statutaires - CMAM",
  description: "Outil d'extraction des ratios statutaires des émetteurs en portefeuille",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="font-sans bg-gray-50 min-h-screen flex flex-col">
        <header className="bg-primary text-white shadow-lg">
          <div className="container mx-auto px-4 py-5">
            <Link
              href="/"
              className="inline-block transition-opacity hover:opacity-80"
            >
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <span className="bg-white/10 p-2 rounded-lg">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
                  </svg>
                </span>
                Extraction Ratios Statutaires
              </h1>
              <p className="text-blue-200 mt-1 text-sm">CMAM - Middle Office</p>
            </Link>
          </div>
        </header>
        <main className="container mx-auto px-4 py-8 flex-1">
          {children}
        </main>
        <footer className="bg-gray-100 border-t border-gray-200">
          <div className="container mx-auto px-4 py-4 text-center text-sm text-gray-600">
            <p>&copy; 2026 CMAM. Tous droits réservés.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
