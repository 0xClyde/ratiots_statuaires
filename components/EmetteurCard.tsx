'use client';

import type { Emetteur, Extraction } from '@/types';
import { formatCurrency, formatNumber, formatSeuils } from '@/lib/extraction';

interface EmetteurCardProps {
  emetteur: Emetteur;
  extraction?: Extraction;
  onSave?: () => void;
  onExport?: () => void;
  saving?: boolean;
}

export default function EmetteurCard({
  emetteur,
  extraction,
  onSave,
  onExport,
  saving,
}: EmetteurCardProps) {
  return (
    <div className="bg-white rounded-lg shadow-lg p-6 border-l-4 border-primary">
      <div className="mb-4">
        <h2 className="text-2xl font-bold text-gray-900">{emetteur.denomination}</h2>
        <div className="flex gap-4 mt-2 text-sm text-gray-600">
          <span>SIREN: <span className="font-mono font-semibold">{emetteur.siren}</span></span>
          {emetteur.isin && (
            <span>ISIN: <span className="font-mono font-semibold">{emetteur.isin}</span></span>
          )}
          {emetteur.secteur && (
            <span>Secteur: <span className="font-semibold">{emetteur.secteur}</span></span>
          )}
        </div>
      </div>

      {extraction && (
        <>
          <div className="border-t border-gray-200 pt-4 mb-4">
            <h3 className="text-lg font-semibold mb-3 text-primary">📊 Données extraites</h3>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-gray-600">Capital social</p>
                <p className="text-lg font-semibold">
                  {formatCurrency(extraction.capital_social, extraction.capital_devise)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Nombre d'actions</p>
                <p className="text-lg font-semibold">
                  {formatNumber(extraction.nombre_actions)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Droits de vote théoriques</p>
                <p className="text-lg font-semibold">
                  {formatNumber(extraction.droits_vote_theoriques)}
                </p>
              </div>
              <div>
                <p className="text-sm text-gray-600">Droits de vote exerçables</p>
                <p className="text-lg font-semibold">
                  {formatNumber(extraction.droits_vote_exercables)}
                </p>
              </div>
            </div>
            <div className="mt-4">
              <p className="text-sm text-gray-600">Seuils statutaires</p>
              <p className="text-sm font-mono mt-1">
                {formatSeuils(extraction.seuils_statutaires)}
              </p>
            </div>
          </div>

          <div className="border-t border-gray-200 pt-4 mb-4">
            <div className="flex items-center justify-between text-sm">
              <div>
                <span className="text-gray-600">Source: </span>
                <span className="font-semibold">{extraction.source_type}</span>
                {extraction.source_url && (
                  <a
                    href={extraction.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="ml-2 text-primary hover:underline"
                  >
                    Voir la source →
                  </a>
                )}
              </div>
              {extraction.document_date && (
                <div>
                  <span className="text-gray-600">Date: </span>
                  <span className="font-semibold">
                    {new Date(extraction.document_date).toLocaleDateString('fr-FR')}
                  </span>
                </div>
              )}
            </div>
            <div className="mt-2">
              <span className="text-gray-600 text-sm">Confiance: </span>
              <div className="inline-flex items-center">
                <div className="w-32 h-2 bg-gray-200 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-green-500"
                    style={{ width: `${(extraction.confidence_score || 0) * 100}%` }}
                  />
                </div>
                <span className="ml-2 text-sm font-semibold">
                  {((extraction.confidence_score || 0) * 100).toFixed(0)}%
                </span>
              </div>
            </div>
            {extraction.notes && (
              <p className="text-xs text-gray-500 mt-2 italic">{extraction.notes}</p>
            )}
          </div>

          <div className="flex gap-3">
            {onSave && (
              <button
                onClick={onSave}
                disabled={saving}
                className="px-6 py-2 bg-green-600 text-white rounded-md hover:bg-green-700 transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed"
              >
                {saving ? 'Sauvegarde...' : '💾 Sauvegarder'}
              </button>
            )}
            {onExport && (
              <button
                onClick={onExport}
                className="px-6 py-2 bg-primary text-white rounded-md hover:bg-secondary transition-colors"
              >
                📥 Exporter Excel
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
