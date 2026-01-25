'use client';

import { useState, useEffect, use } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { StatutsAnalysis, Emetteur } from '@/types';

// Liste des émetteurs du portefeuille pour récupérer les infos de base
const PORTFOLIO_EMETTEURS: Record<string, { denomination: string; secteur: string }> = {
  "662042449": { denomination: "BNP Paribas", secteur: "Banque" },
  "552120222": { denomination: "Société Générale", secteur: "Banque" },
  "784608416": { denomination: "Crédit Agricole SA", secteur: "Banque" },
  "542051180": { denomination: "TotalEnergies SE", secteur: "Énergie" },
  "395030844": { denomination: "Sanofi", secteur: "Santé" },
  "380129866": { denomination: "Orange SA", secteur: "Télécom" },
  "542107651": { denomination: "Engie", secteur: "Utilities" },
  "403210032": { denomination: "Veolia Environnement", secteur: "Utilities" },
  "775670417": { denomination: "LVMH", secteur: "Luxe" },
  "632012100": { denomination: "L'Oréal", secteur: "Consommation" },
  "552096281": { denomination: "Air Liquide", secteur: "Industrie" },
  "542048574": { denomination: "Schneider Electric", secteur: "Industrie" },
  "552032534": { denomination: "Danone", secteur: "Agroalimentaire" },
  "582041943": { denomination: "Pernod Ricard", secteur: "Boissons" },
  "552037806": { denomination: "Vinci", secteur: "BTP" },
  "572015246": { denomination: "Bouygues", secteur: "BTP" },
  "652014051": { denomination: "Carrefour", secteur: "Distribution" },
  "572093920": { denomination: "Axa", secteur: "Assurance" },
  "562082909": { denomination: "Safran", secteur: "Aéronautique" },
  "552075020": { denomination: "Kering", secteur: "Luxe" },
};

interface ExtendedEmetteur extends Emetteur {
  forme_juridique?: string;
  siege_social?: string;
}

interface ExtractionWithRawData {
  id?: string;
  capital_social?: number;
  capital_devise?: string;
  nombre_actions?: number;
  source_url?: string;
  document_date?: string;
  extraction_date?: string;
  confidence_score?: number;
  raw_data?: {
    capital?: {
      montant?: number;
      devise?: string;
      nombre_actions?: number;
      valeur_nominale?: number;
      article_reference?: string;
    };
    droits_vote?: {
      droits_doubles?: {
        existe?: boolean;
        conditions?: string;
      };
      principe?: string;
      article_reference?: string;
    };
    seuils_franchissement?: {
      statutaires?: Array<{
        seuil: string;
        type?: string;
        obligation: string;
        delai?: string;
        article?: string;
      }>;
      legaux?: string[];
      sanction?: string;
    };
  };
}

function formatNumber(num: number | undefined): string {
  if (num === undefined || num === null) return '-';
  return new Intl.NumberFormat('fr-FR').format(num);
}

function formatCurrency(amount: number | undefined, devise: string = 'EUR'): string {
  if (amount === undefined || amount === null) return '-';
  return new Intl.NumberFormat('fr-FR', {
    style: 'currency',
    currency: devise,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}

export default function EmetteurDetailPage({
  params,
}: {
  params: Promise<{ siren: string }>;
}) {
  const { siren } = use(params);
  const router = useRouter();

  const [emetteur, setEmetteur] = useState<ExtendedEmetteur | null>(null);
  const [extraction, setExtraction] = useState<ExtractionWithRawData | null>(null);
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [message, setMessage] = useState('');

  const portfolioInfo = PORTFOLIO_EMETTEURS[siren];
  const denomination = emetteur?.denomination || portfolioInfo?.denomination || 'Émetteur inconnu';

  useEffect(() => {
    loadEmetteurData();
    window.scrollTo(0, 0);
  }, [siren]);

  const loadEmetteurData = async () => {
    setLoading(true);
    try {
      const { getEmetteurBySiren, getExtractionHistory } = await import('@/lib/supabase');

      // Get emetteur info
      const emetteurData = await getEmetteurBySiren(siren);
      if (emetteurData) {
        setEmetteur(emetteurData);
      } else if (portfolioInfo) {
        setEmetteur({
          siren,
          denomination: portfolioInfo.denomination,
          secteur: portfolioInfo.secteur,
        });
      }

      // Get latest extraction for this emetteur
      const history = await getExtractionHistory(100);
      const latestExtraction = history.find(
        (ext: { emetteurs?: { siren: string } }) => ext.emetteurs?.siren === siren
      );
      if (latestExtraction) {
        setExtraction(latestExtraction);
      }
    } catch (error) {
      console.error('Error loading emetteur data:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = async () => {
    setAnalyzing(true);
    setMessage('');

    try {
      const response = await fetch('/api/analyze-statuts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ siren }),
      });

      const data = await response.json();

      if (data.success) {
        setMessage('Analyse terminée avec succès !');
        await loadEmetteurData();
      } else {
        setMessage(data.error || 'Erreur lors de l\'analyse');
      }
    } catch (error) {
      console.error('Error analyzing:', error);
      setMessage('Erreur lors de l\'analyse');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      const response = await fetch(`/api/download-statuts?siren=${siren}`);
      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `statuts-${siren}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        const errorData = await response.json();
        setMessage(errorData.error || 'Erreur lors du téléchargement');
      }
    } catch (error) {
      console.error('Error downloading:', error);
      setMessage('Erreur lors du téléchargement');
    } finally {
      setDownloading(false);
    }
  };

  const handleExport = async () => {
    if (!extraction) return;
    setExporting(true);

    try {
      const response = await fetch('/api/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          extractions: [{
            ...extraction,
            emetteurs: {
              denomination,
              siren,
            },
          }],
        }),
      });

      if (response.ok) {
        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `export-${siren}-${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      }
    } catch (error) {
      console.error('Error exporting:', error);
    } finally {
      setExporting(false);
    }
  };

  const rawData = extraction?.raw_data;
  const capitalData = rawData?.capital;
  const droitsVote = rawData?.droits_vote;
  const seuilsData = rawData?.seuils_franchissement;

  const confidencePercent = Math.round((extraction?.confidence_score || 0) * 100);
  const confidenceColor =
    confidencePercent >= 80
      ? 'bg-green-500'
      : confidencePercent >= 60
        ? 'bg-yellow-500'
        : 'bg-red-500';

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-center">
          <svg className="animate-spin h-12 w-12 mx-auto text-primary" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <p className="mt-4 text-gray-600">Chargement des données...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Navigation */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <button
            onClick={() => router.push('/')}
            className="inline-flex items-center gap-2 text-primary hover:text-secondary transition-colors mb-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
            Retour au portefeuille
          </button>
          {/* Breadcrumb */}
          <nav className="flex items-center gap-2 text-sm text-gray-500">
            <Link href="/" className="hover:text-primary transition-colors">Accueil</Link>
            <span>/</span>
            <span className="text-gray-900 font-medium">{denomination}</span>
          </nav>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap gap-3">
          <button
            onClick={handleAnalyze}
            disabled={analyzing}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-semibold shadow-md"
          >
            {analyzing ? (
              <>
                <svg className="animate-spin h-5 w-5" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Analyse en cours...
              </>
            ) : (
              <>
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                Lancer l'analyse Claude
              </>
            )}
          </button>

          <button
            onClick={handleDownloadPDF}
            disabled={downloading}
            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-secondary transition-colors disabled:opacity-50 font-medium"
          >
            {downloading ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Téléchargement...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Télécharger les statuts (PDF)
              </>
            )}
          </button>

          <button
            onClick={handleExport}
            disabled={!extraction || exporting}
            className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors disabled:opacity-50 font-medium border border-gray-300"
          >
            {exporting ? (
              <>
                <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                Export...
              </>
            ) : (
              <>
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                </svg>
                Exporter (Excel)
              </>
            )}
          </button>
        </div>
      </div>

      {/* Message */}
      {message && (
        <div className={`p-4 rounded-lg ${message.includes('succès') ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
          {message}
        </div>
      )}

      {/* Card 1: Informations générales */}
      <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2 bg-primary/10 rounded-lg">
            <svg className="w-6 h-6 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900">Informations générales</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Dénomination sociale</p>
            <p className="text-lg font-semibold text-gray-900">{denomination}</p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">SIREN / RCS</p>
            <p className="text-lg font-semibold text-gray-900 font-mono">{siren}</p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Forme juridique</p>
            <p className="text-lg font-semibold text-gray-900">{emetteur?.forme_juridique || emetteur?.secteur || portfolioInfo?.secteur || '-'}</p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Siège social</p>
            <p className="text-lg font-semibold text-gray-900">{emetteur?.siege_social || '-'}</p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Date des statuts</p>
            <p className="text-lg font-semibold text-gray-900">
              {extraction?.document_date ? new Date(extraction.document_date).toLocaleDateString('fr-FR') : '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Card 2: Capital & Actions */}
      <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2 bg-blue-100 rounded-lg">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900">Capital & Actions</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Capital social</p>
            <p className="text-xl font-bold text-gray-900">
              {formatCurrency(capitalData?.montant || extraction?.capital_social, capitalData?.devise || extraction?.capital_devise)}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Nombre d'actions</p>
            <p className="text-xl font-bold text-gray-900">
              {formatNumber(capitalData?.nombre_actions || extraction?.nombre_actions)}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Valeur nominale</p>
            <p className="text-xl font-bold text-gray-900">
              {capitalData?.valeur_nominale ? formatCurrency(capitalData.valeur_nominale, capitalData?.devise || 'EUR') : '-'}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Article de référence</p>
            <p className="text-xl font-bold text-gray-900">
              {capitalData?.article_reference || '-'}
            </p>
          </div>
        </div>
      </div>

      {/* Card 3: Droits de vote */}
      <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2 bg-purple-100 rounded-lg">
            <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900">Droits de vote</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className={`rounded-lg p-4 ${droitsVote?.droits_doubles?.existe ? 'bg-green-50 border border-green-200' : 'bg-gray-50'}`}>
            <p className="text-sm text-gray-500">Droit de vote double</p>
            <p className={`text-xl font-bold ${droitsVote?.droits_doubles?.existe ? 'text-green-700' : 'text-gray-900'}`}>
              {droitsVote?.droits_doubles?.existe ? 'Oui' : droitsVote ? 'Non' : '-'}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4 md:col-span-2">
            <p className="text-sm text-gray-500">Conditions</p>
            <p className="text-lg font-semibold text-gray-900">
              {droitsVote?.droits_doubles?.conditions || '-'}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Article de référence</p>
            <p className="text-xl font-bold text-gray-900">
              {droitsVote?.article_reference || '-'}
            </p>
          </div>
        </div>
        {droitsVote?.principe && (
          <div className="mt-4 bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm font-medium text-blue-800">Principe</p>
            <p className="text-sm text-blue-700 mt-1">{droitsVote.principe}</p>
          </div>
        )}
      </div>

      {/* Card 4: Seuils de franchissement */}
      <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2 bg-orange-100 rounded-lg">
            <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-gray-900">Seuils de franchissement</h2>
            <span className="text-yellow-500">*</span>
          </div>
        </div>

        {/* Seuils statutaires */}
        {seuilsData?.statutaires && seuilsData.statutaires.length > 0 ? (
          <div className="mb-6">
            <h3 className="text-lg font-semibold text-gray-700 mb-3">Seuils STATUTAIRES</h3>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-blue-200">
                <thead>
                  <tr className="bg-blue-50">
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-800 uppercase tracking-wider">Seuil</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-800 uppercase tracking-wider">Type</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-800 uppercase tracking-wider">Obligation</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-800 uppercase tracking-wider">Délai</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold text-blue-800 uppercase tracking-wider">Article</th>
                  </tr>
                </thead>
                <tbody className="bg-blue-50/30 divide-y divide-blue-100">
                  {seuilsData.statutaires.map((seuil, index) => (
                    <tr key={index}>
                      <td className="px-4 py-3 text-sm font-bold text-primary">{seuil.seuil}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{seuil.type || 'Statutaire'}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{seuil.obligation}</td>
                      <td className="px-4 py-3 text-sm text-gray-700">{seuil.delai || '-'}</td>
                      <td className="px-4 py-3 text-sm text-gray-500">{seuil.article || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="mb-6 bg-gray-50 rounded-lg p-4 text-gray-500">
            Aucun seuil statutaire spécifique identifié
          </div>
        )}

        {/* Seuils légaux */}
        <div className="mb-6">
          <h3 className="text-lg font-semibold text-gray-700 mb-3">Seuils LÉGAUX (Code de commerce)</h3>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead>
                <tr className="bg-gray-100">
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Seuil</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Type</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Obligation</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Délai</th>
                  <th className="px-4 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Article</th>
                </tr>
              </thead>
              <tbody className="bg-gray-50/50 divide-y divide-gray-100">
                {(seuilsData?.legaux && seuilsData.legaux.length > 0 ? seuilsData.legaux : ['5%', '10%', '15%', '20%', '25%', '30%', '33,33%', '50%', '66,67%', '90%', '95%']).map((seuil, index) => (
                  <tr key={index}>
                    <td className="px-4 py-3 text-sm font-bold text-gray-700">{seuil}</td>
                    <td className="px-4 py-3 text-sm text-gray-700">Légal</td>
                    <td className="px-4 py-3 text-sm text-gray-700">Déclaration AMF</td>
                    <td className="px-4 py-3 text-sm text-gray-700">4 jours de bourse</td>
                    <td className="px-4 py-3 text-sm text-gray-500">L. 233-7 C. com.</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Sanction */}
        <div className="bg-red-50 border border-red-200 rounded-lg p-4">
          <p className="text-sm font-medium text-red-800">Sanction en cas de non-déclaration</p>
          <p className="text-sm text-red-700 mt-1">
            {seuilsData?.sanction || "Privation des droits de vote pour les actions excédant la fraction non déclarée (art. L. 233-14 C. com.)"}
          </p>
        </div>
      </div>

      {/* Card 5: Métadonnées */}
      <div className="bg-white rounded-xl shadow-lg p-6 border border-gray-200">
        <div className="flex items-center gap-3 mb-5">
          <div className="p-2 bg-gray-100 rounded-lg">
            <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-900">Métadonnées</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Source du document</p>
            <p className="text-lg font-semibold text-gray-900">
              {extraction?.source_url ? 'Pappers + Claude AI' : '-'}
            </p>
            {extraction?.source_url && (
              <a href={extraction.source_url} target="_blank" rel="noopener noreferrer" className="text-xs text-blue-600 hover:underline truncate block mt-1">
                {extraction.source_url}
              </a>
            )}
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Date d'extraction</p>
            <p className="text-lg font-semibold text-gray-900">
              {extraction?.extraction_date ? new Date(extraction.extraction_date).toLocaleDateString('fr-FR') : '-'}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Score de confiance</p>
            {extraction?.confidence_score !== undefined ? (
              <div className="flex items-center gap-2 mt-1">
                <div className="flex-1 bg-gray-200 rounded-full h-2.5">
                  <div
                    className={`h-2.5 rounded-full ${confidenceColor}`}
                    style={{ width: `${confidencePercent}%` }}
                  />
                </div>
                <span className="text-lg font-bold text-gray-900">{confidencePercent}%</span>
              </div>
            ) : (
              <p className="text-lg font-semibold text-gray-900">-</p>
            )}
          </div>
        </div>
      </div>

      {/* Empty state if no extraction */}
      {!extraction && (
        <div className="text-center py-12 bg-white rounded-xl shadow-lg border border-gray-200">
          <svg className="mx-auto h-16 w-16 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <h3 className="mt-4 text-lg font-medium text-gray-900">Aucune analyse disponible</h3>
          <p className="mt-2 text-gray-500">Lancez une analyse Claude pour extraire les ratios statutaires de cet émetteur.</p>
          <button
            onClick={handleAnalyze}
            disabled={analyzing}
            className="mt-6 inline-flex items-center gap-2 px-6 py-3 bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors font-semibold"
          >
            {analyzing ? 'Analyse en cours...' : 'Lancer l\'analyse Claude'}
          </button>
        </div>
      )}
    </div>
  );
}
