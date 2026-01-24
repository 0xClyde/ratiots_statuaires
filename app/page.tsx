'use client';

import { useState, useEffect } from 'react';
import SearchBar from '@/components/SearchBar';
import EmetteurCard from '@/components/EmetteurCard';
import ExtractionResult from '@/components/ExtractionResult';
import ExportButton from '@/components/ExportButton';
import type { Emetteur, Extraction } from '@/types';

interface SearchResult {
  siren: string;
  denomination: string;
  secteur?: string;
  capital?: number;
  ville?: string;
  code_postal?: string;
}

interface ExtractionHistory extends Extraction {
  emetteurs?: {
    denomination: string;
    siren: string;
    isin?: string;
  };
}

export default function Home() {
  const [loading, setLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [selectedEmetteur, setSelectedEmetteur] = useState<Emetteur | null>(null);
  const [selectedExtraction, setSelectedExtraction] = useState<Extraction | null>(null);
  const [history, setHistory] = useState<ExtractionHistory[]>([]);
  const [message, setMessage] = useState<string>('');

  // Load history on mount
  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    try {
      const response = await fetch('/api/export?limit=10');
      if (response.ok) {
        const blob = await response.blob();
        // For history display, we need to fetch from Supabase directly
        // For simplicity, we'll use a different approach
        fetchHistory();
      }
    } catch (error) {
      console.error('Error loading history:', error);
    }
  };

  const fetchHistory = async () => {
    try {
      // This would ideally be a separate API route, but for PoC we can use client-side Supabase
      const { getExtractionHistory } = await import('@/lib/supabase');
      const data = await getExtractionHistory(10);
      setHistory(data);
    } catch (error) {
      console.error('Error fetching history:', error);
    }
  };

  const handleSearch = async (query: string) => {
    setLoading(true);
    setMessage('');
    setSearchResults([]);
    setSelectedEmetteur(null);
    setSelectedExtraction(null);

    try {
      const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
      const data = await response.json();

      if (data.results && data.results.length > 0) {
        setSearchResults(data.results);
      } else {
        setMessage(data.message || 'Aucun résultat trouvé');
      }
    } catch (error) {
      console.error('Search error:', error);
      setMessage('Erreur lors de la recherche');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectEmetteur = async (result: SearchResult) => {
    setLoading(true);
    setMessage('');

    try {
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ siren: result.siren }),
      });

      const data = await response.json();

      if (data.emetteur && data.extraction) {
        setSelectedEmetteur(data.emetteur);
        setSelectedExtraction(data.extraction);
        setSearchResults([]);
        setMessage('Données extraites avec succès !');
        // Reload history
        fetchHistory();
      } else {
        setMessage('Erreur lors de l\'extraction des données');
      }
    } catch (error) {
      console.error('Extraction error:', error);
      setMessage('Erreur lors de l\'extraction');
    } finally {
      setLoading(false);
    }
  };

  const handleExportSingle = async () => {
    if (!selectedExtraction || !selectedEmetteur) return;

    try {
      const response = await fetch('/api/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          extractions: [{
            ...selectedExtraction,
            emetteurs: {
              denomination: selectedEmetteur.denomination,
              siren: selectedEmetteur.siren,
              isin: selectedEmetteur.isin,
            },
          }],
        }),
      });

      if (!response.ok) {
        throw new Error('Export failed');
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `extraction-${selectedEmetteur.siren}-${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
    } catch (error) {
      console.error('Export error:', error);
      alert('Erreur lors de l\'export');
    }
  };

  return (
    <div className="space-y-8">
      {/* Search Section */}
      <section>
        <h2 className="text-xl font-semibold mb-4">Rechercher un émetteur</h2>
        <SearchBar onSearch={handleSearch} loading={loading} />
        {message && (
          <p className={`mt-4 text-center ${message.includes('succès') ? 'text-green-600' : 'text-gray-600'}`}>
            {message}
          </p>
        )}
      </section>

      {/* Search Results */}
      {searchResults.length > 0 && (
        <section>
          <h2 className="text-xl font-semibold mb-4">Résultats</h2>
          <div className="grid gap-4">
            {searchResults.map((result) => (
              <button
                key={result.siren}
                onClick={() => handleSelectEmetteur(result)}
                className="bg-white rounded-lg shadow p-4 hover:shadow-md transition-shadow text-left border-2 border-transparent hover:border-primary"
                disabled={loading}
              >
                <h3 className="font-semibold text-lg">{result.denomination}</h3>
                <div className="flex gap-4 mt-2 text-sm text-gray-600">
                  <span>SIREN: <span className="font-mono">{result.siren}</span></span>
                  {result.secteur && <span>Secteur: {result.secteur}</span>}
                  {result.ville && <span>📍 {result.ville}</span>}
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Selected Emetteur */}
      {selectedEmetteur && selectedExtraction && (
        <section>
          <h2 className="text-xl font-semibold mb-4">Données extraites</h2>
          <EmetteurCard
            emetteur={selectedEmetteur}
            extraction={selectedExtraction}
            onExport={handleExportSingle}
          />
        </section>
      )}

      {/* History Section */}
      {history.length > 0 && (
        <section>
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-xl font-semibold">Historique des extractions</h2>
            <ExportButton />
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {history.map((extraction) => (
              <ExtractionResult key={extraction.id} extraction={extraction} />
            ))}
          </div>
        </section>
      )}

      {/* Empty State */}
      {!loading && searchResults.length === 0 && !selectedEmetteur && history.length === 0 && !message && (
        <div className="text-center py-16 text-gray-500">
          <p className="text-lg">Recherchez un émetteur pour commencer</p>
          <p className="text-sm mt-2">Exemples : BNP Paribas, TotalEnergies, Sanofi...</p>
        </div>
      )}
    </div>
  );
}
