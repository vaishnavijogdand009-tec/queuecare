// Neumorphism design tokens.
// A soft-UI surface shares one base colour with its background and gets its depth from a pair of
// shadows: a light one from the top-left and a dark one to the bottom-right. Pressed or selected
// controls swap to the inset (pressed-in) version of the same pair.
// Shadows use React Native's `boxShadow` style (New Architecture, enabled by default in Expo SDK 54).

export const colors = {
  bg: '#E4E9F1',
  light: '#FFFFFF',
  shade: '#B6BFCE',
  text: '#1F2937',
  textMuted: '#556074',
  border: 'rgba(255,255,255,0.65)',
  primary: '#0F766E',
  primaryDark: '#0B5C56',
  primarySoft: '#CFE7E4',
  onPrimary: '#FFFFFF',
  danger: '#B3261E',
  warning: '#8A5A00',
  success: '#17703F',
  info: '#2A57C4',
  disabled: '#8C97A8',
};

export const radius = { sm: 12, md: 18, lg: 24, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 28 };

export const font = {
  title: { fontSize: 26, fontWeight: '800' as const, color: colors.text, letterSpacing: -0.3 },
  heading: { fontSize: 20, fontWeight: '700' as const, color: colors.text },
  subheading: { fontSize: 16, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, fontWeight: '400' as const, color: colors.text, lineHeight: 22 },
  muted: { fontSize: 14, fontWeight: '400' as const, color: colors.textMuted, lineHeight: 20 },
  label: { fontSize: 13, fontWeight: '600' as const, color: colors.textMuted },
  number: { fontSize: 64, fontWeight: '800' as const, color: colors.primary, letterSpacing: -2 },
};

export const raised = (depth = 6) =>
  `${depth}px ${depth}px ${depth * 2}px ${colors.shade}, -${depth}px -${depth}px ${depth * 2}px ${colors.light}`;

export const inset = (depth = 5) =>
  `inset ${depth}px ${depth}px ${depth * 2}px ${colors.shade}, inset -${depth}px -${depth}px ${depth * 2}px ${colors.light}`;

export const raisedPrimary = (depth = 5) =>
  `${depth}px ${depth}px ${depth * 2}px rgba(11,92,86,0.45), -${depth}px -${depth}px ${depth * 2}px ${colors.light}`;

export const statusColor = (status: string) => {
  switch (status) {
    case 'Waiting':
    case 'Booked':
      return colors.info;
    case 'Called':
      return colors.warning;
    case 'Serving':
    case 'Confirmed':
      return colors.primary;
    case 'Completed':
      return colors.success;
    case 'Cancelled':
    case 'No-show':
      return colors.danger;
    default:
      return colors.textMuted;
  }
};
