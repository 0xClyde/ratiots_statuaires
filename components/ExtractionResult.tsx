'use client';

import type { Extraction } from '@/types';
import { formatCurrency, formatNumber } from '@/lib/extraction';

interface ExtractionResultProps {
  extraction: Extraction & {
    emetteurs?: {
      denomination: string;
      siren: string;
      isin?: string;
    };
  };
}

export default function ExtractionResult({ extraction }: ExtractionResultProps) {
  return (
    <div className="bg-white rounded-lg shadow p-4 hover:shadow-md transition-shadow">
      <div className="flex justify-between items-start">
        <div className="flex-1">
          <h3 className="font-semibold text-gray-900">
            {extraction.emetteurs?.denomination || 'N/A'}
          </h3>
          <p className="text-sm text-gray-600 mt-1">
            SIREN: {extraction.emetteurs?.siren || 'N/A'}
            {extraction.emetteurs?.isin && ` | ISIN: ${extraction.emetteurs.isin}`}
          </p>
        </div>
        <div className="text-right">
          <p className="text-sm text-gray-600">
            {extraction.extraction_date
              ? new Date(extraction.extraction_date).toLocaleDateString('fr-FR')
              : 'N/A'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mt-4">
        <div>
          <p className="text-xs text-gray-600">Capital</p>
          <p className="text-sm font-semibold">
            {formatCurrency(extraction.capital_social, extraction.capital_devise)}
          </p>
        </div>
        <div>
          <p className="text-xs text-gray-600">Actions</p>
          <p className="text-sm font-semibold">{formatNumber(extraction.nombre_actions)}</p>
        </div>
      </div>
    </div>
  );
}
