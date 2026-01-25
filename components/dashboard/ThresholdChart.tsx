'use client';

import type { ThresholdProximity } from '@/types';

interface ThresholdChartProps {
  proximities: ThresholdProximity[];
  loading?: boolean;
}

export default function ThresholdChart({ proximities, loading }: ThresholdChartProps) {
  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="h-5 w-5 bg-gray-200 rounded animate-pulse" />
          <div className="h-5 w-48 bg-gray-200 rounded animate-pulse" />
        </div>
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="animate-pulse">
              <div className="h-4 w-32 bg-gray-200 rounded mb-2" />
              <div className="h-6 bg-gray-100 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (proximities.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900">Positions proches des seuils</h3>
        </div>
        <div className="text-center py-8 text-gray-500">
          <svg className="mx-auto h-12 w-12 text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p>Aucune position proche d'un seuil</p>
          <p className="text-xs mt-1">Toutes les positions sont a plus de 1% d'un seuil</p>
        </div>
      </div>
    );
  }

  // Find max threshold for scale
  const maxThreshold = Math.max(...proximities.map((p) => p.nearest_threshold));

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-amber-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900">Positions proches des seuils</h3>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-primary" />
            <span className="text-gray-600">Position</span>
          </div>
          <div className="flex items-center gap-1">
            <div className="w-3 h-3 rounded bg-red-500" />
            <span className="text-gray-600">Seuil</span>
          </div>
        </div>
      </div>

      <div className="space-y-5">
        {proximities.map((prox, index) => {
          const positionPct = (prox.position_pct / maxThreshold) * 100;
          const thresholdPct = (prox.nearest_threshold / maxThreshold) * 100;
          const isStatutaire = prox.type_seuil === 'statutaire';
          const isCritical = prox.distance_pct < 0.5;

          return (
            <div key={`${prox.emetteur.siren}-${index}`}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="font-medium text-gray-900 text-sm">
                    {prox.emetteur.denomination}
                  </span>
                  <span
                    className={`text-xs px-1.5 py-0.5 rounded ${
                      isStatutaire
                        ? 'bg-purple-100 text-purple-700'
                        : 'bg-blue-100 text-blue-700'
                    }`}
                  >
                    {isStatutaire ? 'Statutaire' : 'Legal'}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-gray-600">
                    {prox.position_pct.toFixed(2)}%
                  </span>
                  <span className="text-gray-400">→</span>
                  <span className={isCritical ? 'text-red-600 font-semibold' : 'text-amber-600'}>
                    {prox.nearest_threshold}%
                  </span>
                  <span className={`font-medium ${isCritical ? 'text-red-600' : 'text-amber-600'}`}>
                    ({prox.distance_pct.toFixed(2)}%)
                  </span>
                </div>
              </div>

              <div className="relative h-6 bg-gray-100 rounded-full overflow-hidden">
                {/* Position bar */}
                <div
                  className="absolute top-0 left-0 h-full bg-primary rounded-l-full transition-all duration-500"
                  style={{ width: `${positionPct}%` }}
                />

                {/* Threshold marker */}
                <div
                  className="absolute top-0 h-full w-0.5 bg-red-500"
                  style={{ left: `${thresholdPct}%` }}
                >
                  <div className="absolute -top-1 left-1/2 transform -translate-x-1/2">
                    <div className="w-3 h-3 rotate-45 bg-red-500" />
                  </div>
                </div>

                {/* Percentage labels */}
                <div className="absolute inset-0 flex items-center px-3">
                  <span className="text-xs font-medium text-white drop-shadow">
                    {prox.position_pct.toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {proximities.length > 0 && (
        <div className="mt-6 pt-4 border-t border-gray-100">
          <p className="text-xs text-gray-500 text-center">
            {proximities.length} position(s) a moins de 1% d'un seuil de declaration
          </p>
        </div>
      )}
    </div>
  );
}
