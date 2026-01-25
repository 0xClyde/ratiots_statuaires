'use client';

import { useState } from 'react';
import type { AlertWithEmetteur, AlertType, AlertSeverity } from '@/types';

interface AlertsListProps {
  alerts: AlertWithEmetteur[];
  loading?: boolean;
  onAcknowledge?: (alertId: string) => void;
  onResolve?: (alertId: string) => void;
}

const alertTypeLabels: Record<AlertType, string> = {
  nouveaux_statuts: 'Nouveaux statuts',
  seuil_proche: 'Seuil proche',
  seuil_franchi: 'Seuil franchi',
  extraction_obsolete: 'Extraction obsolete',
  changement_seuil: 'Changement seuil',
  changement_capital: 'Changement capital',
};

const severityConfig: Record<AlertSeverity, { bg: string; border: string; icon: string; dot: string }> = {
  info: {
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    icon: 'text-blue-500',
    dot: 'bg-blue-500',
  },
  warning: {
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    icon: 'text-amber-500',
    dot: 'bg-amber-500',
  },
  critical: {
    bg: 'bg-red-50',
    border: 'border-red-200',
    icon: 'text-red-500',
    dot: 'bg-red-500',
  },
};

function getRelativeTime(dateStr: string): string {
  const date = new Date(dateStr);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 60) return `il y a ${diffMins} min`;
  if (diffHours < 24) return `il y a ${diffHours}h`;
  if (diffDays === 1) return 'hier';
  if (diffDays < 7) return `il y a ${diffDays} jours`;
  return date.toLocaleDateString('fr-FR');
}

export default function AlertsList({ alerts, loading, onAcknowledge, onResolve }: AlertsListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <div className="h-5 w-5 bg-gray-200 rounded animate-pulse" />
          <div className="h-5 w-32 bg-gray-200 rounded animate-pulse" />
        </div>
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 bg-gray-100 rounded-lg animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  if (alerts.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
        <div className="flex items-center gap-2 mb-4">
          <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900">Alertes recentes</h3>
        </div>
        <div className="text-center py-8 text-gray-500">
          <svg className="mx-auto h-12 w-12 text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
          <p>Aucune alerte active</p>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <svg className="w-5 h-5 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
          </svg>
          <h3 className="text-lg font-semibold text-gray-900">Alertes recentes</h3>
          <span className="px-2 py-0.5 text-xs font-medium bg-red-100 text-red-700 rounded-full">
            {alerts.length}
          </span>
        </div>
      </div>

      <div className="space-y-3">
        {alerts.map((alert) => {
          const config = severityConfig[alert.severity];
          const isExpanded = expandedId === alert.id;

          return (
            <div
              key={alert.id}
              className={`rounded-lg border ${config.border} ${config.bg} p-4 transition-all cursor-pointer hover:shadow-sm`}
              onClick={() => setExpandedId(isExpanded ? null : alert.id || null)}
            >
              <div className="flex items-start gap-3">
                <div className={`w-2 h-2 rounded-full mt-2 ${config.dot}`} />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-gray-900">
                      {alert.emetteur?.denomination || 'Emetteur inconnu'}
                    </span>
                    <span className="text-xs text-gray-500">
                      {alert.created_at && getRelativeTime(alert.created_at)}
                    </span>
                  </div>
                  <p className="text-sm text-gray-700 mt-1">{alert.message}</p>

                  {isExpanded && alert.data && (
                    <div className="mt-3 pt-3 border-t border-gray-200">
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {alert.data.current_position !== undefined && (
                          <div>
                            <span className="text-gray-500">Position actuelle:</span>
                            <span className="ml-1 font-medium">{alert.data.current_position}%</span>
                          </div>
                        )}
                        {alert.data.threshold !== undefined && (
                          <div>
                            <span className="text-gray-500">Seuil:</span>
                            <span className="ml-1 font-medium">{alert.data.threshold}%</span>
                          </div>
                        )}
                        {alert.data.distance_to_threshold !== undefined && (
                          <div>
                            <span className="text-gray-500">Distance:</span>
                            <span className="ml-1 font-medium">{alert.data.distance_to_threshold.toFixed(2)}%</span>
                          </div>
                        )}
                        {alert.data.days_since !== undefined && (
                          <div>
                            <span className="text-gray-500">Jours depuis extraction:</span>
                            <span className="ml-1 font-medium">{alert.data.days_since}</span>
                          </div>
                        )}
                        {alert.data.pappers_date && (
                          <div>
                            <span className="text-gray-500">Date Pappers:</span>
                            <span className="ml-1 font-medium">{new Date(alert.data.pappers_date).toLocaleDateString('fr-FR')}</span>
                          </div>
                        )}
                        {alert.data.our_date && (
                          <div>
                            <span className="text-gray-500">Notre version:</span>
                            <span className="ml-1 font-medium">{new Date(alert.data.our_date).toLocaleDateString('fr-FR')}</span>
                          </div>
                        )}
                      </div>

                      {(onAcknowledge || onResolve) && (
                        <div className="flex gap-2 mt-3">
                          {onAcknowledge && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onAcknowledge(alert.id!);
                              }}
                              className="px-3 py-1 text-xs font-medium text-gray-700 bg-white border border-gray-300 rounded hover:bg-gray-50"
                            >
                              Marquer vu
                            </button>
                          )}
                          {onResolve && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                onResolve(alert.id!);
                              }}
                              className="px-3 py-1 text-xs font-medium text-white bg-green-600 rounded hover:bg-green-700"
                            >
                              Resoudre
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
                <span className={`text-xs px-2 py-1 rounded-full ${config.bg} ${config.icon} font-medium border ${config.border}`}>
                  {alertTypeLabels[alert.type]}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
