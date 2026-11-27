import { describe, expect, it } from 'vitest';
import tema from '../src/tema.js';

describe('tema odak halkası', () => {
  it('lacivert üst çubukta beyaz halka kullanır, diğer yerlerde teal', () => {
    const kok = tema.components.MuiButtonBase.styleOverrides.root;
    expect(kok['&.Mui-focusVisible'].outline).toContain('#0e7c86');
    expect(kok['.MuiAppBar-root &.Mui-focusVisible'].outlineColor).toBe('#ffffff');
  });
});
