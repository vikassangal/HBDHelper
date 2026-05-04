// Design tokens for HDB-Helper mobile app
export const colors = {
  background: { primary: '#FFFFFF', secondary: '#F8FAFC', tertiary: '#F1F5F9' },
  surface: { primary: '#FFFFFF', secondary: '#F8FAFC', elevated: '#FFFFFF' },
  text: { primary: '#0F172A', secondary: '#64748B', tertiary: '#94A3B8', inverse: '#FFFFFF', brand: '#0055FF' },
  brand: { primary: '#0055FF', primary_light: '#DBEAFE', primary_dark: '#1D4ED8', accent: '#0F172A' },
  semantic: {
    success: '#10B981', success_bg: '#D1FAE5',
    warning: '#F59E0B', warning_bg: '#FEF3C7',
    error: '#EF4444', error_bg: '#FEE2E2',
    info: '#3B82F6', info_bg: '#DBEAFE',
  },
  border: { default: '#E2E8F0', subtle: '#F1F5F9', strong: '#CBD5E1' },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, '2xl': 32, '3xl': 48 } as const;
export const radii = { sm: 6, md: 10, lg: 14, xl: 20, pill: 9999 };
export const shadows = {
  sm: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.04, shadowRadius: 4, elevation: 2 },
  md: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.08, shadowRadius: 8, elevation: 4 },
  lg: { shadowColor: '#0F172A', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.12, shadowRadius: 16, elevation: 8 },
};
export const typography = {
  h1: { fontSize: 32, lineHeight: 40, letterSpacing: -0.5, fontWeight: '700' as const },
  h2: { fontSize: 24, lineHeight: 32, letterSpacing: -0.3, fontWeight: '700' as const },
  h3: { fontSize: 20, lineHeight: 28, letterSpacing: -0.2, fontWeight: '600' as const },
  h4: { fontSize: 18, lineHeight: 26, letterSpacing: -0.1, fontWeight: '600' as const },
  bodyLarge: { fontSize: 16, lineHeight: 24, fontWeight: '400' as const },
  body: { fontSize: 14, lineHeight: 22, fontWeight: '400' as const },
  bodySmall: { fontSize: 12, lineHeight: 18, fontWeight: '500' as const },
  overline: { fontSize: 11, lineHeight: 16, letterSpacing: 1.5, fontWeight: '700' as const, textTransform: 'uppercase' as const },
};
