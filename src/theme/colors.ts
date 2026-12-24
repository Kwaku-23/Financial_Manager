export interface ThemeColors {
  isDark: boolean;
  // Core brand (#064E3B & #F8E7C9)
  emerald: string;
  emeraldDeep: string;
  emeraldMid: string;
  emeraldLight: string;
  cream: string;
  creamSoft: string;
  creamWarm: string;

  // Semantic UI tokens
  bg: string;
  surface: string;
  surfaceAlt: string;
  surfaceElevated: string;
  headerBg: string;
  headerText: string;
  primary: string;
  primaryText: string;
  accent: string;
  text: string;
  textSecondary: string;
  textMuted: string;
  border: string;
  borderStrong: string;
  tabBarBg: string;
  tabActive: string;
  tabInactive: string;
  chipBg: string;
  chipText: string;
  chipActiveBg: string;
  chipActiveText: string;
  inputBg: string;
  inputBorder: string;
  overlay: string;

  // Financial semantics
  income: string;
  incomeBg: string;
  expense: string;
  expenseBg: string;
  warning: string;
  warningBg: string;
  info: string;
  infoBg: string;
  gift: string;
  giftBg: string;
  investment: string;
  investmentBg: string;
}

export const BRAND = {
  emerald: '#064E3B',
  emeraldDeep: '#043528',
  emeraldMid: '#0A684F',
  emeraldLight: '#10B981',
  cream: '#F8E7C9',
  creamSoft: '#FFF9EE',
  creamWarm: '#EFE0C1',
} as const;

export const lightTheme: ThemeColors = {
  isDark: false,
  ...BRAND,

  bg: '#F8E7C9',
  surface: '#FFFBF2',
  surfaceAlt: '#F2E0BC',
  surfaceElevated: '#FFFFFF',
  headerBg: '#064E3B',
  headerText: '#F8E7C9',
  primary: '#064E3B',
  primaryText: '#F8E7C9',
  accent: '#0A684F',
  text: '#063B2C',
  textSecondary: '#235344',
  textMuted: '#537368',
  border: '#E5CFA7',
  borderStrong: '#C9AE7E',
  tabBarBg: '#064E3B',
  tabActive: '#F8E7C9',
  tabInactive: '#7FB1A0',
  chipBg: '#EFE0C1',
  chipText: '#064E3B',
  chipActiveBg: '#064E3B',
  chipActiveText: '#F8E7C9',
  inputBg: '#FFFDF7',
  inputBorder: '#D8C097',
  overlay: 'rgba(4, 34, 25, 0.62)',

  income: '#047857',
  incomeBg: '#D8F3E6',
  expense: '#B42318',
  expenseBg: '#FDE8E6',
  warning: '#B45309',
  warningBg: '#FDECC8',
  info: '#0F766E',
  infoBg: '#D5F0ED',
  gift: '#9A3412',
  giftBg: '#FDE7D4',
  investment: '#1D4ED8',
  investmentBg: '#DBEAFE',
};

export const darkTheme: ThemeColors = {
  isDark: true,
  ...BRAND,

  bg: '#04271E',
  surface: '#06382B',
  surfaceAlt: '#094938',
  surfaceElevated: '#0A4E3C',
  headerBg: '#031F18',
  headerText: '#F8E7C9',
  primary: '#F8E7C9',
  primaryText: '#064E3B',
  accent: '#10B981',
  text: '#F8E7C9',
  textSecondary: '#DFD0B4',
  textMuted: '#9AC0B2',
  border: '#125A46',
  borderStrong: '#1F7A61',
  tabBarBg: '#031F18',
  tabActive: '#F8E7C9',
  tabInactive: '#5E8D7E',
  chipBg: '#0B4D3B',
  chipText: '#F8E7C9',
  chipActiveBg: '#F8E7C9',
  chipActiveText: '#064E3B',
  inputBg: '#042D23',
  inputBorder: '#1A6B54',
  overlay: 'rgba(2, 16, 12, 0.78)',

  income: '#34D399',
  incomeBg: '#0C4F3E',
  expense: '#FCA5A5',
  expenseBg: '#5C1E1E',
  warning: '#FCD34D',
  warningBg: '#4D3B10',
  info: '#5EEAD4',
  infoBg: '#0E4C47',
  gift: '#FDBA74',
  giftBg: '#4E2C15',
  investment: '#93C5FD',
  investmentBg: '#173A66',
};

export const CHART_PALETTE = [
  '#064E3B',
  '#D97706',
  '#0F766E',
  '#B45309',
  '#059669',
  '#9A3412',
  '#1D4ED8',
  '#BE123C',
  '#4D7C0F',
  '#7C3AED',
];
