import React from 'react';
import { ThemeProvider } from '../shared/theme';
import { AppContent } from './AppContent';

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}
