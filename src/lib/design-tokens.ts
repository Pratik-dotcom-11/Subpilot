/**
 * Semantic design tokens for charts, status indicators, and layout metrics.
 * Mirrors CSS custom properties defined in `src/index.css`.
 */
export const DESIGN_TOKENS = {
  chartPalette: [
    'var(--chart-1)',
    'var(--chart-2)',
    'var(--chart-3)',
    'var(--chart-4)',
    'var(--chart-5)',
  ],
  layout: {
    sidebarWidthPx: 256,
    sidebarCollapsedWidthPx: 72,
    navbarHeightPx: 64,
    maxContentWidthClass: 'max-w-7xl',
  },
  motion: {
    fastMs: 150,
    normalMs: 220,
  },
} as const
