import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Extraction Ratios Statutaires - La Française",
  description: "Outil d'extraction des ratios statutaires des émetteurs en portefeuille",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="fr">
      <body className="font-sans">
        <header className="bg-primary text-white shadow-lg">
          <div className="container mx-auto px-4 py-6">
            <h1 className="text-3xl font-bold">🏛️ Extraction Ratios Statutaires</h1>
            <p className="text-blue-100 mt-1">La Française - Middle Office</p>
          </div>
        </header>
        <main className="container mx-auto px-4 py-8">
          {children}
        </main>
        <footer className="bg-gray-100 border-t border-gray-200 mt-16">
          <div className="container mx-auto px-4 py-6 text-center text-sm text-gray-600">
            <p>&copy; 2026 La Française. Tous droits réservés.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
