'use client';

import type { StatutsAnalysis, Emetteur } from '@/types';

interface StatutsAnalysisCardProps {
  analysis: StatutsAnalysis;
  emetteur?: Emetteur;
  sourceUrl?: string;
  onExport?: () => void;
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

export default function StatutsAnalysisCard({
  analysis,
  emetteur,
  sourceUrl,
  onExport,
}: StatutsAnalysisCardProps) {
  const confidencePercent = Math.round((analysis.confidence_score || 0) * 100);
  const confidenceColor =
    confidencePercent >= 80
      ? 'bg-green-500'
      : confidencePercent >= 60
        ? 'bg-yellow-500'
        : 'bg-red-500';

  return (
    <div className="space-y-6">
      {/* Header with company info */}
      {emetteur && (
        <div className="bg-white rounded-lg shadow-lg p-6 border-l-4 border-primary">
          <div className="flex justify-between items-start">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{emetteur.denomination}</h2>
              <div className="flex gap-4 mt-2 text-sm text-gray-600">
                <span>SIREN: <span className="font-mono">{emetteur.siren}</span></span>
                {emetteur.pays && <span>Pays: {emetteur.pays}</span>}
                {emetteur.secteur && <span>Forme: {emetteur.secteur}</span>}
              </div>
            </div>
            {onExport && (
              <button
                onClick={onExport}
                className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-secondary transition-colors"
              >
                Exporter Excel
              </button>
            )}
          </div>
        </div>
      )}

      {/* Section Capital & Actions */}
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
            <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-gray-900">Capital & Actions</h3>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Capital Social</p>
            <p className="text-xl font-bold text-gray-900">
              {formatCurrency(analysis.capital.montant, analysis.capital.devise)}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Nombre d'actions</p>
            <p className="text-xl font-bold text-gray-900">
              {formatNumber(analysis.capital.nombre_actions)}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Valeur nominale</p>
            <p className="text-xl font-bold text-gray-900">
              {formatCurrency(analysis.capital.valeur_nominale, analysis.capital.devise)}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Devise</p>
            <p className="text-xl font-bold text-gray-900">{analysis.capital.devise}</p>
          </div>
        </div>
        {analysis.capital.date_modification && (
          <p className="mt-4 text-sm text-gray-500">
            Derniere modification: {analysis.capital.date_modification}
          </p>
        )}
      </div>

      {/* Section Droits de Vote */}
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
            <svg className="w-6 h-6 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-gray-900">Droits de Vote</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Droits theoriques</p>
            <p className="text-xl font-bold text-gray-900">
              {formatNumber(analysis.droits_vote.theoriques)}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Droits exercables</p>
            <p className="text-xl font-bold text-gray-900">
              {formatNumber(analysis.droits_vote.exercables)}
            </p>
          </div>
          <div className={`rounded-lg p-4 ${analysis.droits_vote.droits_doubles.existe ? 'bg-green-50' : 'bg-gray-50'}`}>
            <p className="text-sm text-gray-500">Droits de vote doubles</p>
            <p className={`text-xl font-bold ${analysis.droits_vote.droits_doubles.existe ? 'text-green-700' : 'text-gray-900'}`}>
              {analysis.droits_vote.droits_doubles.existe ? 'Oui' : 'Non'}
            </p>
          </div>
        </div>
        {analysis.droits_vote.droits_doubles.existe && analysis.droits_vote.droits_doubles.conditions && (
          <div className="mt-4 bg-green-50 border border-green-200 rounded-lg p-4">
            <p className="text-sm font-medium text-green-800">Conditions des droits doubles:</p>
            <p className="text-sm text-green-700 mt-1">{analysis.droits_vote.droits_doubles.conditions}</p>
          </div>
        )}
      </div>

      {/* Section Seuils de Franchissement */}
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
            <svg className="w-6 h-6 text-orange-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-gray-900">Seuils de Franchissement</h3>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Seuils Legaux */}
          <div>
            <h4 className="font-medium text-gray-700 mb-3">Seuils Legaux</h4>
            <div className="flex flex-wrap gap-2">
              {analysis.seuils_franchissement.legaux.map((seuil, index) => (
                <span
                  key={index}
                  className="bg-gray-100 text-gray-700 px-3 py-1 rounded-full text-sm font-medium"
                >
                  {seuil}
                </span>
              ))}
            </div>
          </div>

          {/* Seuils Statutaires */}
          <div>
            <h4 className="font-medium text-gray-700 mb-3">Seuils Statutaires</h4>
            {analysis.seuils_franchissement.statutaires.length > 0 ? (
              <div className="space-y-2">
                {analysis.seuils_franchissement.statutaires.map((seuil, index) => (
                  <div
                    key={index}
                    className="bg-primary/10 border border-primary/20 rounded-lg p-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-primary">{seuil.seuil}</span>
                      {seuil.article_statuts && (
                        <span className="text-xs text-gray-500">{seuil.article_statuts}</span>
                      )}
                    </div>
                    <p className="text-sm text-gray-600 mt-1">{seuil.obligation}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-gray-500 text-sm">Aucun seuil statutaire specifique</p>
            )}
          </div>
        </div>
      </div>

      {/* Section Metadonnees */}
      <div className="bg-white rounded-lg shadow-lg p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-gray-100 rounded-lg flex items-center justify-center">
            <svg className="w-6 h-6 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <h3 className="text-xl font-semibold text-gray-900">Metadonnees</h3>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Date du document</p>
            <p className="text-lg font-semibold text-gray-900">
              {analysis.date_document || '-'}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Date d'extraction</p>
            <p className="text-lg font-semibold text-gray-900">
              {new Date().toLocaleDateString('fr-FR')}
            </p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Source</p>
            <p className="text-lg font-semibold text-gray-900">Pappers + Claude</p>
          </div>
          <div className="bg-gray-50 rounded-lg p-4">
            <p className="text-sm text-gray-500">Score de confiance</p>
            <div className="flex items-center gap-2 mt-1">
              <div className="flex-1 bg-gray-200 rounded-full h-2">
                <div
                  className={`h-2 rounded-full ${confidenceColor}`}
                  style={{ width: `${confidencePercent}%` }}
                />
              </div>
              <span className="text-lg font-bold text-gray-900">{confidencePercent}%</span>
            </div>
          </div>
        </div>

        {sourceUrl && (
          <div className="mt-4">
            <p className="text-sm text-gray-500">Source URL:</p>
            <p className="text-sm text-blue-600 truncate">{sourceUrl}</p>
          </div>
        )}
      </div>
    </div>
  );
}
