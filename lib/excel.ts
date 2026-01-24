import * as XLSX from 'xlsx';
import type { Extraction } from '@/types';
import { formatSeuils } from './extraction';

export interface ExtractionWithEmetteur extends Extraction {
  emetteurs?: {
    denomination: string;
    siren: string;
    isin?: string;
  };
}

export function generateExcel(extractions: ExtractionWithEmetteur[]): Buffer {
  // Prepare data for Excel
  const worksheetData = extractions.map(ext => ({
    'Dénomination': ext.emetteurs?.denomination || 'N/A',
    'SIREN': ext.emetteurs?.siren || 'N/A',
    'ISIN': ext.emetteurs?.isin || 'N/A',
    'Pays': 'FR',
    'Capital Social': ext.capital_social || 0,
    'Devise': ext.capital_devise || 'EUR',
    'Nombre d\'actions': ext.nombre_actions || 0,
    'Droits de vote (théoriques)': ext.droits_vote_theoriques || 0,
    'Droits de vote (exerçables)': ext.droits_vote_exercables || 0,
    'Seuils statutaires': formatSeuils(ext.seuils_statutaires),
    'Source URL': ext.source_url || '',
    'Date document': ext.document_date || '',
    'Date extraction': ext.extraction_date ? new Date(ext.extraction_date).toLocaleDateString('fr-FR') : '',
    'Score confiance': ext.confidence_score || 0,
    'Notes': ext.notes || '',
  }));

  // Create workbook and worksheet
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.json_to_sheet(worksheetData);

  // Set column widths
  worksheet['!cols'] = [
    { wch: 30 }, // Dénomination
    { wch: 12 }, // SIREN
    { wch: 15 }, // ISIN
    { wch: 8 },  // Pays
    { wch: 15 }, // Capital Social
    { wch: 8 },  // Devise
    { wch: 18 }, // Nombre d'actions
    { wch: 25 }, // Droits de vote (théoriques)
    { wch: 25 }, // Droits de vote (exerçables)
    { wch: 40 }, // Seuils statutaires
    { wch: 40 }, // Source URL
    { wch: 15 }, // Date document
    { wch: 15 }, // Date extraction
    { wch: 15 }, // Score confiance
    { wch: 50 }, // Notes
  ];

  // Add worksheet to workbook
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Extractions');

  // Generate buffer
  const excelBuffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

  return excelBuffer;
}
