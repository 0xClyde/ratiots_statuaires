'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';

interface PortfolioEmetteur {
  denomination: string;
  siren: string;
  secteur: string;
  capitalSocial?: number;
  derniereMAJStatuts?: string;
  derniereExtraction?: string;
  status: 'a_jour' | 'a_mettre_a_jour' | 'non_extrait';
}

// Liste des 20 émetteurs du portefeuille
const PORTFOLIO_EMETTEURS: PortfolioEmetteur[] = [
  { denomination: "BNP Paribas", siren: "662042449", secteur: "Banque", status: 'non_extrait' },
  { denomination: "Société Générale", siren: "552120222", secteur: "Banque", status: 'non_extrait' },
  { denomination: "Crédit Agricole SA", siren: "784608416", secteur: "Banque", status: 'non_extrait' },
  { denomination: "TotalEnergies SE", siren: "542051180", secteur: "Énergie", status: 'non_extrait' },
  { denomination: "Sanofi", siren: "395030844", secteur: "Santé", status: 'non_extrait' },
  { denomination: "Orange SA", siren: "380129866", secteur: "Télécom", status: 'non_extrait' },
  { denomination: "Engie", siren: "542107651", secteur: "Utilities", status: 'non_extrait' },
  { denomination: "Veolia Environnement", siren: "403210032", secteur: "Utilities", status: 'non_extrait' },
  { denomination: "LVMH", siren: "775670417", secteur: "Luxe", status: 'non_extrait' },
  { denomination: "L'Oréal", siren: "632012100", secteur: "Consommation", status: 'non_extrait' },
  { denomination: "Air Liquide", siren: "552096281", secteur: "Industrie", status: 'non_extrait' },
  { denomination: "Schneider Electric", siren: "542048574", secteur: "Industrie", status: 'non_extrait' },
  { denomination: "Danone", siren: "552032534", secteur: "Agroalimentaire", status: 'non_extrait' },
  { denomination: "Pernod Ricard", siren: "582041943", secteur: "Boissons", status: 'non_extrait' },
  { denomination: "Vinci", siren: "552037806", secteur: "BTP", status: 'non_extrait' },
  { denomination: "Bouygues", siren: "572015246", secteur: "BTP", status: 'non_extrait' },
  { denomination: "Carrefour", siren: "652014051", secteur: "Distribution", status: 'non_extrait' },
  { denomination: "Axa", siren: "572093920", secteur: "Assurance", status: 'non_extrait' },
  { denomination: "Safran", siren: "562082909", secteur: "Aéronautique", status: 'non_extrait' },
  { denomination: "Kering", siren: "552075020", secteur: "Luxe", status: 'non_extrait' },
];

interface ExtractionData {
  siren: string;
  capitalSocial?: number;
  derniereExtraction?: string;
  derniereMAJStatuts?: string;
}

interface CachedData {
  data: Record<string, ExtractionData>;
  timestamp: number;
}

const CACHE_KEY = 'portfolio_extractions_cache';
const CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

function getCachedData(): CachedData | null {
  if (typeof window === 'undefined') return null;
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    if (cached) {
      return JSON.parse(cached);
    }
  } catch (e) {
    console.error('Error reading cache:', e);
  }
  return null;
}

function setCachedData(data: Map<string, ExtractionData>) {
  if (typeof window === 'undefined') return;
  try {
    const cacheObject: CachedData = {
      data: Object.fromEntries(data),
      timestamp: Date.now(),
    };
    localStorage.setItem(CACHE_KEY, JSON.stringify(cacheObject));
  } catch (e) {
    console.error('Error writing cache:', e);
  }
}

function isCacheValid(cached: CachedData | null): boolean {
  if (!cached) return false;
  return Date.now() - cached.timestamp < CACHE_DURATION;
}

export default function Home() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmetteurs, setSelectedEmetteurs] = useState<Set<string>>(new Set());
  const [extractionData, setExtractionData] = useState<Map<string, ExtractionData>>(new Map());
  const [analyzingBulk, setAnalyzingBulk] = useState(false);
  const [exportingSelection, setExportingSelection] = useState(false);
  const [exportingAll, setExportingAll] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Load from cache first, then fetch if needed
  useEffect(() => {
    const cached = getCachedData();

    // If we have valid cache, use it immediately
    if (cached && Object.keys(cached.data).length > 0) {
      setExtractionData(new Map(Object.entries(cached.data)));
      setLoadingData(false);

      // If cache is still valid, don't refetch
      if (isCacheValid(cached)) {
        return;
      }

      // Cache expired, refresh in background
      loadExtractionData(true);
    } else {
      // No cache, fetch data
      loadExtractionData();
    }
  }, []);

  const loadExtractionData = async (isBackground = false) => {
    if (!isBackground) {
      setLoadingData(true);
    } else {
      setRefreshing(true);
    }

    try {
      const { getAllEmetteurExtractions } = await import('@/lib/supabase');
      const sirens = PORTFOLIO_EMETTEURS.map(e => e.siren);
      const results = await getAllEmetteurExtractions(sirens);

      const dataMap = new Map<string, ExtractionData>();
      results.forEach(({ emetteur, extraction }) => {
        dataMap.set(emetteur.siren, {
          siren: emetteur.siren,
          capitalSocial: extraction.capital_social,
          derniereExtraction: extraction.extraction_date,
          derniereMAJStatuts: extraction.document_date,
        });
      });
      setExtractionData(dataMap);

      // Update cache
      setCachedData(dataMap);
    } catch (error) {
      console.error('Error loading extraction data:', error);
    } finally {
      setLoadingData(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = () => {
    loadExtractionData(true);
  };

  // Merge portfolio with extraction data
  const emetteurs = useMemo(() => {
    return PORTFOLIO_EMETTEURS.map(emetteur => {
      const extData = extractionData.get(emetteur.siren);
      if (extData) {
        const daysSinceExtraction = extData.derniereExtraction
          ? Math.floor((Date.now() - new Date(extData.derniereExtraction).getTime()) / (1000 * 60 * 60 * 24))
          : Infinity;

        return {
          ...emetteur,
          capitalSocial: extData.capitalSocial,
          derniereExtraction: extData.derniereExtraction,
          derniereMAJStatuts: extData.derniereMAJStatuts,
          status: daysSinceExtraction <= 30 ? 'a_jour' : 'a_mettre_a_jour' as const,
        };
      }
      return emetteur;
    });
  }, [extractionData]);

  // Filter emetteurs by search query
  const filteredEmetteurs = useMemo(() => {
    if (!searchQuery.trim()) return emetteurs;
    const query = searchQuery.toLowerCase();
    return emetteurs.filter(e =>
      e.denomination.toLowerCase().includes(query) ||
      e.siren.includes(query) ||
      e.secteur.toLowerCase().includes(query)
    );
  }, [emetteurs, searchQuery]);

  const handleSelectAll = () => {
    if (selectedEmetteurs.size === filteredEmetteurs.length) {
      setSelectedEmetteurs(new Set());
    } else {
      setSelectedEmetteurs(new Set(filteredEmetteurs.map(e => e.siren)));
    }
  };

  const handleSelectEmetteur = (siren: string) => {
    const newSelected = new Set(selectedEmetteurs);
    if (newSelected.has(siren)) {
      newSelected.delete(siren);
    } else {
      newSelected.add(siren);
    }
    setSelectedEmetteurs(newSelected);
  };

  const handleRowClick = (siren: string) => {
    router.push(`/emetteur/${siren}`);
  };

  const handleAnalyzeSelection = async () => {
    if (selectedEmetteurs.size === 0) return;
    setAnalyzingBulk(true);

    try {
      const sirensArray = Array.from(selectedEmetteurs);

      for (let i = 0; i < sirensArray.length; i++) {
        const siren = sirensArray[i];

        await fetch('/api/analyze-statuts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ siren }),
        });

        // Add delay between requests to avoid Claude API rate limiting (429)
        // Wait 3 seconds between each analysis except for the last one
        if (i < sirensArray.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 3000));
        }
      }
      // Force refresh and update cache
      await loadExtractionData(false);
      setSelectedEmetteurs(new Set());
    } catch (error) {
      console.error('Error analyzing selection:', error);
    } finally {
      setAnalyzingBulk(false);
    }
  };

  const handleExportSelection = async () => {
    if (selectedEmetteurs.size === 0) return;
    setExportingSelection(true);

    try {
      const sirens = Array.from(selectedEmetteurs);

      // Send only SIRENs to the API, data will be loaded server-side
      const response = await fetch('/api/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sirens }),
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `export-selection-${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        const errorData = await response.json();
        alert(errorData.error || 'Erreur lors de l\'export');
      }
    } catch (error) {
      console.error('Error exporting selection:', error);
    } finally {
      setExportingSelection(false);
    }
  };

  const handleExportAll = async () => {
    setExportingAll(true);

    try {
      const response = await fetch('/api/export?limit=100');
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `export-complet-${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (error) {
      console.error('Error exporting all:', error);
    } finally {
      setExportingAll(false);
    }
  };

  const formatDate = (dateStr?: string) => {
    if (!dateStr) return '-';
    return new Date(dateStr).toLocaleDateString('fr-FR');
  };

  const formatCurrency = (amount?: number) => {
    if (!amount) return '-';
    return new Intl.NumberFormat('fr-FR', {
      style: 'currency',
      currency: 'EUR',
      notation: 'compact',
      maximumFractionDigits: 1,
    }).format(amount);
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'a_jour':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
            <span className="w-2 h-2 bg-green-500 rounded-full"></span>
            À jour
          </span>
        );
      case 'a_mettre_a_jour':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
            <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
            À mettre à jour
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600">
            <span className="w-2 h-2 bg-gray-400 rounded-full"></span>
            Non extrait
          </span>
        );
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Section */}
      <section className="text-center py-6">
        <h1 className="text-3xl font-bold text-primary">Extraction Ratios Statutaires</h1>
        <p className="text-gray-600 mt-2">CMAM - Middle Office</p>
      </section>

      {/* Actions Bar */}
      <section className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
        {/* Search + Refresh */}
        <div className="flex items-center gap-3 flex-1 max-w-lg">
          <div className="relative flex-1">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
            </div>
            <input
              type="text"
              placeholder="Rechercher par nom, SIREN ou secteur..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="block w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-primary focus:border-primary"
            />
          </div>
          <button
            onClick={handleRefresh}
            disabled={refreshing}
            className="inline-flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 border border-gray-300"
            title="Rafraîchir depuis la base de données"
          >
            <svg className={`h-5 w-5 ${refreshing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleAnalyzeSelection}
            disabled={selectedEmetteurs.size === 0 || analyzingBulk}
            className="inline-flex items-center gap-2 px-4 py-2 bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-sm"
          >
            {analyzingBulk ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Analyse en cours...
              </>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
                Analyser la sélection ({selectedEmetteurs.size})
              </>
            )}
          </button>

          <button
            onClick={handleExportSelection}
            disabled={selectedEmetteurs.size === 0 || exportingSelection}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-sm"
          >
            {exportingSelection ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Export...
              </>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Exporter la sélection
              </>
            )}
          </button>

          <button
            onClick={handleExportAll}
            disabled={exportingAll}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium shadow-sm border border-gray-300"
          >
            {exportingAll ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Export...
              </>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Exporter tout
              </>
            )}
          </button>
        </div>
      </section>

      {/* Emetteurs Table */}
      <section className="bg-white rounded-xl shadow-lg overflow-hidden border border-gray-200 relative">
        {(loadingData || refreshing) && (
          <div className="absolute inset-0 bg-white/70 flex items-center justify-center z-10">
            <div className="flex items-center gap-3">
              <svg className="animate-spin h-6 w-6 text-primary" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <span className="text-gray-600">{refreshing ? 'Rafraîchissement...' : 'Chargement...'}</span>
            </div>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th scope="col" className="px-4 py-3 text-left">
                  <input
                    type="checkbox"
                    checked={filteredEmetteurs.length > 0 && selectedEmetteurs.size === filteredEmetteurs.length}
                    onChange={handleSelectAll}
                    className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary cursor-pointer"
                  />
                </th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Émetteur
                </th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  SIREN
                </th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Secteur
                </th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Capital Social
                </th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Dern. MAJ Statuts
                </th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Dern. Extraction
                </th>
                <th scope="col" className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {filteredEmetteurs.map((emetteur) => (
                <tr
                  key={emetteur.siren}
                  className="hover:bg-gray-50 transition-colors cursor-pointer"
                  onClick={() => handleRowClick(emetteur.siren)}
                >
                  <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                    <input
                      type="checkbox"
                      checked={selectedEmetteurs.has(emetteur.siren)}
                      onChange={() => handleSelectEmetteur(emetteur.siren)}
                      className="w-4 h-4 text-primary border-gray-300 rounded focus:ring-primary cursor-pointer"
                    />
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-medium text-gray-900">{emetteur.denomination}</div>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-mono text-sm text-gray-600">{emetteur.siren}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {emetteur.secteur}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {formatCurrency(emetteur.capitalSocial)}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {formatDate(emetteur.derniereMAJStatuts)}
                  </td>
                  <td className="px-4 py-3 text-sm text-gray-600">
                    {formatDate(emetteur.derniereExtraction)}
                  </td>
                  <td className="px-4 py-3">
                    {getStatusBadge(emetteur.status)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredEmetteurs.length === 0 && (
          <div className="text-center py-12 text-gray-500">
            <svg className="mx-auto h-12 w-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            <p className="mt-4">Aucun émetteur trouvé pour "{searchQuery}"</p>
          </div>
        )}
      </section>

      {/* Stats */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-lg shadow p-4 border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-green-100 rounded-lg">
              <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-sm text-gray-500">À jour</p>
              <p className="text-xl font-bold text-gray-900">
                {emetteurs.filter(e => e.status === 'a_jour').length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-yellow-100 rounded-lg">
              <svg className="w-5 h-5 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-sm text-gray-500">À mettre à jour</p>
              <p className="text-xl font-bold text-gray-900">
                {emetteurs.filter(e => e.status === 'a_mettre_a_jour').length}
              </p>
            </div>
          </div>
        </div>
        <div className="bg-white rounded-lg shadow p-4 border border-gray-200">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-gray-100 rounded-lg">
              <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            </div>
            <div>
              <p className="text-sm text-gray-500">Non extrait</p>
              <p className="text-xl font-bold text-gray-900">
                {emetteurs.filter(e => e.status === 'non_extrait').length}
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
