import { createTheme } from '@mui/material';

/** Uygulamanın ortak teması (kullanıcı sayfaları ve yönetim alanı). */
const tema = createTheme({
  palette: {
    primary: { main: '#1f3a68' },
    secondary: { main: '#0e7c86' },
    background: { default: '#f5f7fb', paper: '#ffffff' },
    divider: '#e3e8f0',
  },
  shape: { borderRadius: 12 },
  typography: {
    fontFamily: '"Inter", "Helvetica", "Arial", sans-serif',
    h1: { fontWeight: 600 },
    h2: { fontWeight: 600 },
    h3: { fontWeight: 600 },
    h4: { fontWeight: 600 },
    h5: { fontWeight: 600 },
    h6: { fontWeight: 600 },
    button: { textTransform: 'none', fontWeight: 600 },
  },
  components: {
    MuiPaper: {
      styleOverrides: {
        outlined: { borderColor: '#e3e8f0' },
      },
    },
    MuiCard: {
      defaultProps: { variant: 'outlined' },
      styleOverrides: { root: { borderColor: '#e3e8f0', borderRadius: 12 } },
    },
    MuiAppBar: {
      styleOverrides: {
        root: { '& a:focus-visible': { outline: '3px solid #ffffff', outlineOffset: 2 } },
      },
    },
    MuiButtonBase: {
      styleOverrides: {
        root: {
          '&.Mui-focusVisible': { outline: '3px solid #0e7c86', outlineOffset: 2 },
          // Lacivert üst çubukta teal halka yetersiz kontrast verir; beyaz halka kullanılır.
          '.MuiAppBar-root &.Mui-focusVisible': { outlineColor: '#ffffff' },
        },
      },
    },
  },
});

export default tema;
