// Shared design tokens. Change a colour here and every page that uses it updates.
// Palette based on the Swiss-minimal direction from ui-ux-pro-max.
export const colors = {
  primary: '#1E3A8A',
  onPrimary: '#FFFFFF',
  secondary: '#3B82F6',
  accent: '#C2410C', // darkened from #EA580C so white text passes 4.5:1
  onAccent: '#FFFFFF',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  textMuted: '#475569', // above 4.5:1 on white
  border: '#CBD5E1',
  inputBorder: '#64748B', // about 4.8:1 on white, meets the 3:1 rule for control boundaries
  primarySoft: '#DBEAFE',
  danger: '#B91C1C',
  success: '#15803D',
  warning: '#B45309',
  focus: '#1E3A8A',
} as const;

export const radius = { sm: 8, md: 12 } as const;

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;

export const font = {
  family:
    "'Atkinson Hyperlegible', system-ui, -apple-system, 'Segoe UI', sans-serif",
  body: 16,
} as const;

export const shadow = '0 1px 2px rgba(15, 23, 42, 0.06)';