import React from 'react';

export const light = {
  bg: '#F7F8FB',
  ink: '#1B1D24',
  muted: '#696E7C',
  accent: '#FE3C72',
  error: '#EF4444',
  surface: '#FFFFFF',
  soft: '#F1F3F8',
  border: '#E5E8EF',
  primary: '#FE3C72',
  onPrimary: '#FFFFFF',
};

export const dark = {
  bg: '#0F1115',
  ink: '#F5F6FA',
  muted: '#A6ADBD',
  accent: '#FF4B7F',
  error: '#F87171',
  surface: '#181A20',
  soft: '#22252E',
  border: '#2E323D',
  primary: '#FF4B7F',
  onPrimary: '#FFFFFF',
};

export const Palette = React.createContext(light);

export function useSemanticColors() {
  const p = React.useContext(Palette);
  const isDark = p === dark;
  return {
    isDark,
    accentSoft: isDark ? 'rgba(255, 75, 127, 0.16)' : 'rgba(254, 60, 114, 0.10)',
    errorSoft: isDark ? 'rgba(248, 113, 113, 0.14)' : 'rgba(220, 38, 38, 0.08)',
    success: isDark ? '#34D399' : '#059669',
    successSoft: isDark ? 'rgba(52, 211, 153, 0.14)' : 'rgba(5, 150, 105, 0.10)',
    warning: isDark ? '#FBBF24' : '#D97706',
    warningSoft: isDark ? 'rgba(251, 191, 36, 0.14)' : 'rgba(217, 119, 6, 0.10)',
  };
}
