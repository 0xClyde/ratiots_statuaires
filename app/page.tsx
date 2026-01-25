'use client';

import { useState, useEffect } from 'react';
import SearchBar from '@/components/SearchBar';
import EmetteurCard from '@/components/EmetteurCard';
import ExtractionResult from '@/components/ExtractionResult';
import ExportButton from '@/components/ExportButton';
import StatutsAnalysisCard from '@/components/StatutsAnalysisCard';
import type { Emetteur, Extraction, StatutsAnalysis } from '@/types';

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
  const [analyzingStatuts, setAnalyzingStatuts] = useState(false);
  const [searchResults, setSearchResults] = useState<SearchResult[]>([]);
  const [selectedEmetteur, setSelectedEmetteur] = useState<Emetteur | null>(null);
  const [selectedExtraction, setSelectedExtraction] = useState<Extraction | null>(null);
  const [statutsAnalysis, setStatutsAnalysis] = useState<StatutsAnalysis | null>(null);
  const [analysisSourceUrl, setAnalysisSourceUrl] = useState<string | null>(null);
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
    setStatutsAnalysis(null);
    setAnalysisSourceUrl(null);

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

  const handleAnalyzeStatuts = async (siren: string) => {
    setAnalyzingStatuts(true);
    setMessage('');
    setStatutsAnalysis(null);

    try {
      const response = await fetch('/api/analyze-statuts', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ siren }),
      });

      const data = await response.json();

      if (data.success && data.analysis) {
        setStatutsAnalysis(data.analysis);
        setAnalysisSourceUrl(data.source_url);
        if (data.emetteur) {
          setSelectedEmetteur(data.emetteur);
        }
        setMessage('Analyse des statuts terminee avec succes !');
        fetchHistory();
      } else {
        setMessage(data.error || 'Erreur lors de l\'analyse des statuts');
      }
    } catch (error) {
      console.error('Statuts analysis error:', error);
      setMessage('Erreur lors de l\'analyse des statuts');
    } finally {
      setAnalyzingStatuts(false);
    }
  };

  const handleDownloadStatuts = async (siren: string, denomination: string) => {
    try {
      setMessage('Telechargement des statuts en cours...');
      const response = await fetch(`/api/download-statuts?siren=${siren}`);

      if (!response.ok) {
        const errorData = await response.json();
        setMessage(errorData.error || 'Erreur lors du telechargement');
        return;
      }

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `statuts-${siren}-${denomination.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);
      setMessage('Statuts telecharges avec succes !');
    } catch (error) {
      console.error('Download error:', error);
      setMessage('Erreur lors du telechargement des statuts');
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
          <h2 className="text-xl font-semibold mb-4">Resultats</h2>
          <div className="grid gap-4">
            {searchResults.map((result) => (
              <div
                key={result.siren}
                className="bg-white rounded-lg shadow p-4 border-2 border-transparent hover:border-primary transition-all"
              >
                <h3 className="font-semibold text-lg">{result.denomination}</h3>
                <div className="flex gap-4 mt-2 text-sm text-gray-600">
                  <span>SIREN: <span className="font-mono">{result.siren}</span></span>
                  {result.secteur && <span>Secteur: {result.secteur}</span>}
                  {result.ville && <span>Ville: {result.ville}</span>}
                </div>
                <div className="flex flex-wrap gap-3 mt-4">
                  <button
                    onClick={() => handleSelectEmetteur(result)}
                    disabled={loading || analyzingStatuts}
                    className="bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50"
                  >
                    Extraction rapide (Pappers)
                  </button>
                  <button
                    onClick={() => handleDownloadStatuts(result.siren, result.denomination)}
                    disabled={loading || analyzingStatuts}
                    className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Telecharger statuts (PDF)
                  </button>
                  <button
                    onClick={() => handleAnalyzeStatuts(result.siren)}
                    disabled={loading || analyzingStatuts}
                    className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-secondary transition-colors disabled:opacity-50 flex items-center gap-2"
                  >
                    {analyzingStatuts ? (
                      <>
                        <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                        </svg>
                        Analyse en cours...
                      </>
                    ) : (
                      <>Analyser les statuts (Claude AI)</>
                    )}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Statuts Analysis (Claude AI) */}
      {statutsAnalysis && selectedEmetteur && (
        <section>
          <h2 className="text-xl font-semibold mb-4">Analyse des Statuts (Claude AI)</h2>
          <StatutsAnalysisCard
            analysis={statutsAnalysis}
            emetteur={selectedEmetteur}
            sourceUrl={analysisSourceUrl || undefined}
            onExport={handleExportSingle}
          />
        </section>
      )}

      {/* Selected Emetteur (Pappers extraction) */}
      {selectedEmetteur && selectedExtraction && !statutsAnalysis && (
        <section>
          <h2 className="text-xl font-semibold mb-4">Donnees extraites (Pappers)</h2>
          <EmetteurCard
            emetteur={selectedEmetteur}
            extraction={selectedExtraction}
            onExport={handleExportSingle}
          />
          <div className="mt-4">
            <button
              onClick={() => handleAnalyzeStatuts(selectedEmetteur.siren)}
              disabled={analyzingStatuts}
              className="bg-primary text-white px-6 py-3 rounded-lg hover:bg-secondary transition-colors disabled:opacity-50 flex items-center gap-2"
            >
              {analyzingStatuts ? (
                <>
                  <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  Analyse en cours...
                </>
              ) : (
                <>Analyser les statuts en detail (Claude AI)</>
              )}
            </button>
          </div>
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
