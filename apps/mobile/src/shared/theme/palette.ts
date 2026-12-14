import React from 'react';

export const light = {
  bg: '#F7F5F8',
  ink: '#1C1B22',
  muted: '#666474',
  accent: '#C83C59',
  error: '#DC2626',
  surface: '#FFFFFF',
  soft: '#F1EEF3',
  border: '#E5E1EC',
  primary: '#C83C59',
  onPrimary: '#FFFFFF',
};

export const dark = {
  bg: '#111116',
  ink: '#F7F6FA',
  muted: '#A19EAE',
  accent: '#E85A76',
  error: '#F87171',
  surface: '#1C1D24',
  soft: '#272933',
  border: '#343646',
  primary: '#E85A76',
  onPrimary: '#FFFFFF',
};

export const Palette = React.createContext(light);

export function useSemanticColors() {
  const p = React.useContext(Palette);
  const isDark = p === dark;
  return {
    isDark,
    accentSoft: isDark ? 'rgba(232, 90, 118, 0.16)' : 'rgba(200, 60, 89, 0.10)',
    errorSoft: isDark ? 'rgba(248, 113, 113, 0.14)' : 'rgba(220, 38, 38, 0.08)',
    success: isDark ? '#34D399' : '#059669',
    successSoft: isDark ? 'rgba(52, 211, 153, 0.14)' : 'rgba(5, 150, 105, 0.10)',
    warning: isDark ? '#FBBF24' : '#D97706',
    warningSoft: isDark ? 'rgba(251, 191, 36, 0.14)' : 'rgba(217, 119, 6, 0.10)',
  };
}
