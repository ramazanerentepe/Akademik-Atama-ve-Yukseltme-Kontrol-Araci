import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { tarihYaz } from '../src/tarih.js';
import FaaliyetTablosu from '../src/bilesenler/FaaliyetTablosu.jsx';

describe('tarihYaz', () => {
  it("'YYYY-MM-DD' metnini parçalarından GG.AA.YYYY yapar", () => {
    expect(tarihYaz('2022-01-01')).toBe('01.01.2022');
    expect(tarihYaz('2027-12-31')).toBe('31.12.2027');
  });

  it('ISO tarih-saat metnini yerel saate çevirip yerel tarihi yazar', () => {
    const metin = '2026-11-25T22:30:00Z';
    const an = new Date(metin);
    const iki = (n) => String(n).padStart(2, '0');
    const beklenen = `${iki(an.getDate())}.${iki(an.getMonth() + 1)}.${an.getFullYear()}`;
    expect(tarihYaz(metin)).toBe(beklenen);
  });

  it('boş ya da tanınmayan girdide boş metin döner', () => {
    expect(tarihYaz('')).toBe('');
    expect(tarihYaz(null)).toBe('');
    expect(tarihYaz(undefined)).toBe('');
    expect(tarihYaz('dün')).toBe('');
    expect(tarihYaz('Tarihsiz')).toBe('');
  });
});

describe('FaaliyetTablosu tarih sütunu', () => {
  it('saklanan YYYY-MM-DD tarihini kayma olmadan gösterir', () => {
    const faaliyet = { id: 'a', kod: 'A-1a', baslik: 'Makale', tarih: '2022-01-01' };
    render(<FaaliyetTablosu faaliyetler={[faaliyet]} rapor={null} onDuzenle={() => {}} onSil={() => {}} />);
    expect(screen.getByText('01.01.2022')).toBeInTheDocument();
  });
});
