import * as XLSX from 'xlsx';
import type { Extraction } from '@/types';

export interface ExtractionWithEmetteur extends Extraction {
  emetteurs?: {
    denomination: string;
    siren: string;
    isin?: string;
    forme_juridique?: string;
  };
}

export function generateExcel(extractions: ExtractionWithEmetteur[]): Buffer {
  // Prepare data for Excel with new columns structure
  const worksheetData = extractions.map(ext => {
    // Extract raw_data if available for extended fields
    const rawData = ext.raw_data as {
      capital?: {
        montant?: number;
        devise?: string;
        nombre_actions?: number;
        valeur_nominale?: number;
      };
      droits_vote?: {
        droits_doubles?: {
          existe?: boolean;
          conditions?: string;
        };
      };
      seuils_franchissement?: {
        statutaires?: Array<{
          seuil: string;
          obligation?: string;
        }>;
        legaux?: string[];
        sanction?: string;
      };
    } | undefined;

    // Format statutory thresholds
    const seuilsStatutaires = rawData?.seuils_franchissement?.statutaires
      ? rawData.seuils_franchissement.statutaires.map(s => s.seuil).join('; ')
      : formatLegacySeuils(ext.seuils_statutaires);

    // Check if legal thresholds are mentioned
    const seuilsLegaux = rawData?.seuils_franchissement?.legaux && rawData.seuils_franchissement.legaux.length > 0
      ? 'Oui'
      : 'Non';

    // Get double voting info
    const droitsDoubles = rawData?.droits_vote?.droits_doubles;

    return {
      'Dénomination': ext.emetteurs?.denomination || 'N/A',
      'SIREN': ext.emetteurs?.siren || 'N/A',
      'Forme juridique': ext.emetteurs?.forme_juridique || '',
      'Capital social': rawData?.capital?.montant || ext.capital_social || 0,
      'Devise': rawData?.capital?.devise || ext.capital_devise || 'EUR',
      'Nombre d\'actions': rawData?.capital?.nombre_actions || ext.nombre_actions || 0,
      'Valeur nominale': rawData?.capital?.valeur_nominale || '',
      'Droit de vote double': droitsDoubles?.existe ? 'Oui' : 'Non',
      'Conditions vote double': droitsDoubles?.conditions || '',
      'Seuils statutaires': seuilsStatutaires,
      'Seuils légaux rappelés': seuilsLegaux,
      'Sanction non-déclaration': rawData?.seuils_franchissement?.sanction || 'Privation des droits de vote (art. L. 233-14 C. com.)',
      'Date statuts': ext.document_date || '',
      'Date extraction': ext.extraction_date ? new Date(ext.extraction_date).toLocaleDateString('fr-FR') : '',
      'Score confiance': ext.confidence_score ? `${Math.round(ext.confidence_score * 100)}%` : '',
      'Source URL': ext.source_url || '',
    };
  });

  // Create workbook and worksheet
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(worksheetData);

  // Set column widths
  worksheet['!cols'] = [
    { wch: 30 }, // Dénomination
    { wch: 12 }, // SIREN
    { wch: 15 }, // Forme juridique
    { wch: 18 }, // Capital social
    { wch: 8 },  // Devise
    { wch: 18 }, // Nombre d'actions
    { wch: 15 }, // Valeur nominale
    { wch: 18 }, // Droit de vote double
    { wch: 40 }, // Conditions vote double
    { wch: 30 }, // Seuils statutaires
    { wch: 18 }, // Seuils légaux rappelés
    { wch: 50 }, // Sanction non-déclaration
    { wch: 15 }, // Date statuts
    { wch: 15 }, // Date extraction
    { wch: 15 }, // Score confiance
    { wch: 50 }, // Source URL
  ];

  // Add worksheet to workbook
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Ratios Statutaires');

  // Generate buffer
  const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

  return excelBuffer;
}

// Helper function to format legacy seuils_statutaires format
function formatLegacySeuils(seuils?: Array<{ seuil: number; type: string }>): string {
  if (!seuils || seuils.length === 0) return '';
  return seuils
    .filter(s => s.type === 'statutaire')
    .map(s => `${s.seuil}%`)
    .join('; ');
}
