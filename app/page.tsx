'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import StatsCards from '@/components/dashboard/StatsCards';
import AlertsList from '@/components/dashboard/AlertsList';
import ThresholdChart from '@/components/dashboard/ThresholdChart';
import type { DashboardStats, AlertWithEmetteur, ThresholdProximity } from '@/types';

interface PortfolioEmetteur {
  denomination: string;
  siren: string;
  secteur: string;
  capitalSocial?: number;
  derniereMAJStatuts?: string;
  derniereExtraction?: string;
  status: 'a_jour' | 'a_mettre_a_jour' | 'non_extrait';
}

// Liste des 20 emetteurs du portefeuille
const PORTFOLIO_EMETTEURS: PortfolioEmetteur[] = [
  { denomination: "BNP Paribas", siren: "662042449", secteur: "Banque", status: 'non_extrait' },
  { denomination: "Societe Generale", siren: "552120222", secteur: "Banque", status: 'non_extrait' },
  { denomination: "Credit Agricole SA", siren: "784608416", secteur: "Banque", status: 'non_extrait' },
  { denomination: "TotalEnergies SE", siren: "542051180", secteur: "Energie", status: 'non_extrait' },
  { denomination: "Sanofi", siren: "395030844", secteur: "Sante", status: 'non_extrait' },
  { denomination: "Orange SA", siren: "380129866", secteur: "Telecom", status: 'non_extrait' },
  { denomination: "Engie", siren: "542107651", secteur: "Utilities", status: 'non_extrait' },
  { denomination: "Veolia Environnement", siren: "403210032", secteur: "Utilities", status: 'non_extrait' },
  { denomination: "LVMH", siren: "775670417", secteur: "Luxe", status: 'non_extrait' },
  { denomination: "L'Oreal", siren: "632012100", secteur: "Consommation", status: 'non_extrait' },
  { denomination: "Air Liquide", siren: "552096281", secteur: "Industrie", status: 'non_extrait' },
  { denomination: "Schneider Electric", siren: "542048574", secteur: "Industrie", status: 'non_extrait' },
  { denomination: "Danone", siren: "552032534", secteur: "Agroalimentaire", status: 'non_extrait' },
  { denomination: "Pernod Ricard", siren: "582041943", secteur: "Boissons", status: 'non_extrait' },
  { denomination: "Vinci", siren: "552037806", secteur: "BTP", status: 'non_extrait' },
  { denomination: "Bouygues", siren: "572015246", secteur: "BTP", status: 'non_extrait' },
  { denomination: "Carrefour", siren: "652014051", secteur: "Distribution", status: 'non_extrait' },
  { denomination: "Axa", siren: "572093920", secteur: "Assurance", status: 'non_extrait' },
  { denomination: "Safran", siren: "562082909", secteur: "Aeronautique", status: 'non_extrait' },
  { denomination: "Kering", siren: "552075020", secteur: "Luxe", status: 'non_extrait' },
];

interface ExtractionData {
  siren: string;
  capitalSocial?: number;
  derniereExtraction?: string;
  derniereMAJStatuts?: string;
}

type ViewTab = 'dashboard' | 'portfolio';

export default function Home() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<ViewTab>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedEmetteurs, setSelectedEmetteurs] = useState<Set<string>>(new Set());
  const [extractionData, setExtractionData] = useState<Map<string, ExtractionData>>(new Map());
  const [analyzingBulk, setAnalyzingBulk] = useState(false);
  const [exportingSelection, setExportingSelection] = useState(false);
  const [exportingAll, setExportingAll] = useState(false);
  const [loadingData, setLoadingData] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Dashboard state
  const [stats, setStats] = useState<DashboardStats>({
    total_emetteurs: 0,
    extractions_a_jour: 0,
    alertes_actives: 0,
    seuils_proches: 0,
    extractions_ce_mois: 0,
    extractions_obsoletes: 0,
  });
  const [alerts, setAlerts] = useState<AlertWithEmetteur[]>([]);
  const [proximities, setProximities] = useState<ThresholdProximity[]>([]);
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingAlerts, setLoadingAlerts] = useState(true);
  const [checkingStatuts, setCheckingStatuts] = useState(false);

  // Load dashboard data
  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoadingStats(true);
    setLoadingAlerts(true);

    try {
      // Load stats and proximities
      const statsRes = await fetch('/api/dashboard/stats?proximities=true&margin=1.0');
      const statsData = await statsRes.json();
      if (statsData.success) {
        setStats(statsData.stats);
        setProximities(statsData.proximities || []);
      }
    } catch (error) {
      console.error('Error loading stats:', error);
    } finally {
      setLoadingStats(false);
    }

    try {
      // Load alerts
      const alertsRes = await fetch('/api/alerts?limit=10');
      const alertsData = await alertsRes.json();
      if (alertsData.success) {
        setAlerts(alertsData.alerts);
      }
    } catch (error) {
      console.error('Error loading alerts:', error);
    } finally {
      setLoadingAlerts(false);
    }
  };

  // Load extraction data on mount
  useEffect(() => {
    loadExtractionData();
  }, []);

  const loadExtractionData = async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoadingData(true);
    }

    try {
      const sirens = PORTFOLIO_EMETTEURS.map(e => e.siren);
      const response = await fetch('/api/portfolio/extractions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sirens }),
      });

      const data = await response.json();

      if (data.success && data.data) {
        const dataMap = new Map<string, ExtractionData>();
        data.data.forEach(({ emetteur, extraction }: { emetteur: { siren: string }; extraction: { capital_social?: number; extraction_date?: string; document_date?: string } }) => {
          dataMap.set(emetteur.siren, {
            siren: emetteur.siren,
            capitalSocial: extraction.capital_social,
            derniereExtraction: extraction.extraction_date,
            derniereMAJStatuts: extraction.document_date,
          });
        });
        setExtractionData(dataMap);
      }
    } catch (error) {
      console.error('Error loading extraction data:', error);
    } finally {
      setLoadingData(false);
      setRefreshing(false);
    }
  };

  const handleRefresh = async () => {
    loadExtractionData(true);
    loadDashboardData();
  };

  const handleCheckStatuts = async () => {
    setCheckingStatuts(true);
    try {
      const res = await fetch('/api/alerts/check-statuts', { method: 'POST' });
      const data = await res.json();
      if (data.success && data.alerts_created > 0) {
        // Refresh alerts to show new ones
        await loadDashboardData();
        alert(`${data.alerts_created} nouveau(x) statut(s) detecte(s) !`);
      } else if (data.success) {
        alert('Tous les statuts sont a jour.');
      } else {
        alert(data.error || 'Erreur lors de la verification');
      }
    } catch (error) {
      console.error('Error checking statuts:', error);
      alert('Erreur de connexion lors de la verification des statuts.');
    } finally {
      setCheckingStatuts(false);
    }
  };

  const handleAcknowledgeAlert = async (alertId: string) => {
    try {
      const res = await fetch('/api/alerts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertId, status: 'acknowledged' }),
      });
      if (res.ok) {
        setAlerts(prev => prev.filter(a => a.id !== alertId));
        setStats(prev => ({ ...prev, alertes_actives: Math.max(0, prev.alertes_actives - 1) }));
      }
    } catch (error) {
      console.error('Error acknowledging alert:', error);
    }
  };

  const handleResolveAlert = async (alertId: string) => {
    try {
      const res = await fetch('/api/alerts', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ alertId, status: 'resolved' }),
      });
      if (res.ok) {
        setAlerts(prev => prev.filter(a => a.id !== alertId));
        setStats(prev => ({ ...prev, alertes_actives: Math.max(0, prev.alertes_actives - 1) }));
      }
    } catch (error) {
      console.error('Error resolving alert:', error);
    }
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
        if (i < sirensArray.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 3000));
        }
      }
      await loadExtractionData(true);
      await loadDashboardData();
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
        const message = errorData.hint
          ? `${errorData.error}\n\n${errorData.hint}`
          : errorData.error || 'Erreur lors de l\'export';
        alert(message);
      }
    } catch (error) {
      console.error('Error exporting selection:', error);
      alert('Erreur de connexion lors de l\'export. Verifiez votre connexion internet.');
    } finally {
      setExportingSelection(false);
    }
  };

  const handleExportAll = async () => {
    setExportingAll(true);

    try {
      const response = await fetch('/api/export?limit=50');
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
      } else {
        const errorData = await response.json();
        const message = errorData.hint
          ? `${errorData.error}\n\n${errorData.hint}`
          : errorData.error || 'Erreur lors de l\'export';
        alert(message);
      }
    } catch (error) {
      console.error('Error exporting all:', error);
      alert('Erreur de connexion lors de l\'export. Verifiez votre connexion internet.');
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
            A jour
          </span>
        );
      case 'a_mettre_a_jour':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
            <span className="w-2 h-2 bg-yellow-500 rounded-full"></span>
            A mettre a jour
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
    <div className="space-y-6">
      {/* Header */}
      <section className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div className="flex items-center gap-4">
          <img
            src="https://rvhvcptwyzrdelzvbayv.supabase.co/storage/v1/object/public/Logo%20LF/logoGLF.svg"
            alt="La Française"
            className="h-10"
          />
          <div className="border-l border-gray-300 pl-4">
            <p className="text-gray-500 text-sm">Suivi des ratios statutaires et alertes reglementaires</p>
          </div>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center gap-2 bg-gray-100 p-1 rounded-lg">
          <button
            onClick={() => setActiveTab('dashboard')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === 'dashboard'
                ? 'bg-white text-primary shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" />
              </svg>
              Dashboard
            </span>
          </button>
          <button
            onClick={() => setActiveTab('portfolio')}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-all ${
              activeTab === 'portfolio'
                ? 'bg-white text-primary shadow-sm'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            <span className="flex items-center gap-2">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
              </svg>
              Portefeuille
            </span>
          </button>
        </div>

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          <button
            onClick={handleCheckStatuts}
            disabled={checkingStatuts}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors border border-blue-200 shadow-sm disabled:opacity-50"
            title="Verifier si de nouveaux statuts sont disponibles sur Pappers"
          >
            {checkingStatuts ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Verification...
              </>
            ) : (
              <>
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Verifier statuts
              </>
            )}
          </button>
          <button
            onClick={handleRefresh}
            disabled={refreshing || loadingStats}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white text-gray-700 rounded-lg hover:bg-gray-50 transition-colors border border-gray-200 shadow-sm disabled:opacity-50"
          >
            <svg className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            Rafraichir
          </button>
        </div>
      </section>

      {/* Dashboard View */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          {/* Stats Cards */}
          <StatsCards stats={stats} loading={loadingStats} />

          {/* Alerts and Threshold Chart Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <AlertsList
              alerts={alerts}
              loading={loadingAlerts}
              onAcknowledge={handleAcknowledgeAlert}
              onResolve={handleResolveAlert}
            />
            <ThresholdChart proximities={proximities} loading={loadingStats} />
          </div>

          {/* Quick Stats Summary */}
          <div className="bg-gradient-to-r from-primary to-secondary rounded-xl p-6 text-white">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-lg font-semibold">Resume conformite</h3>
                <p className="text-blue-100 text-sm mt-1">
                  {stats.extractions_a_jour} extractions a jour sur {stats.total_emetteurs} emetteurs suivis
                </p>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-center">
                  <p className="text-3xl font-bold">{stats.extractions_obsoletes}</p>
                  <p className="text-xs text-blue-100">Obsoletes (&gt;60j)</p>
                </div>
                <div className="text-center">
                  <p className="text-3xl font-bold">{stats.alertes_actives}</p>
                  <p className="text-xs text-blue-100">Alertes actives</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Portfolio View */}
      {activeTab === 'portfolio' && (
        <div className="space-y-6">
          {/* Actions Bar */}
          <section className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
            {/* Search */}
            <div className="relative flex-1 max-w-lg">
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
                    Analyser ({selectedEmetteurs.size})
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
                    Exporter
                  </>
                )}
              </button>

              <button
                onClick={handleExportAll}
                disabled={exportingAll}
                className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 font-medium shadow-sm border border-gray-300"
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
                    Tout exporter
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
                  <span className="text-gray-600">{refreshing ? 'Rafraichissement...' : 'Chargement...'}</span>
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
                      Emetteur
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
                <p className="mt-4">Aucun emetteur trouve pour "{searchQuery}"</p>
              </div>
            )}
          </section>

          {/* Portfolio Stats */}
          <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white rounded-lg shadow p-4 border border-gray-200">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-green-100 rounded-lg">
                  <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm text-gray-500">A jour</p>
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
                  <p className="text-sm text-gray-500">A mettre a jour</p>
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
      )}
    </div>
  );
}
