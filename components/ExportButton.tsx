'use client';

import { useState } from 'react';

interface ExportButtonProps {
  onExport?: () => Promise<void>;
  disabled?: boolean;
}

export default function ExportButton({ onExport, disabled }: ExportButtonProps) {
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    if (onExport) {
      setLoading(true);
      try {
        await onExport();
      } catch (error) {
        console.error('Export error:', error);
      } finally {
        setLoading(false);
      }
    } else {
      // Default export behavior - fetch from API
      setLoading(true);
      try {
        const response = await fetch('/api/export');
        if (!response.ok) {
          throw new Error('Export failed');
        }

        const blob = await response.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `extractions-ratios-${new Date().toISOString().split('T')[0]}.xlsx`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } catch (error) {
        console.error('Export error:', error);
        alert('Erreur lors de l\'export');
      } finally {
        setLoading(false);
      }
    }
  };

  return (
    <button
      onClick={handleExport}
      disabled={disabled || loading}
      className="px-6 py-3 bg-primary text-white rounded-md hover:bg-secondary transition-colors disabled:bg-gray-400 disabled:cursor-not-allowed flex items-center gap-2"
    >
      📊 {loading ? 'Export en cours...' : 'Exporter tout l\'historique'}
    </button>
  );
}
