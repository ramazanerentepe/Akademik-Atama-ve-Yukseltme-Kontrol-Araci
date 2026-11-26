import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { KuralSeti } from '@akademik-puan/hesaplama';
import PuanOnizleme from '../src/bilesenler/PuanOnizleme.jsx';
import { kuralSeti as kuralSetiJson } from './yardimcilar/kuralSeti.js';

const kuralSeti = KuralSeti.jsondanOlustur(kuralSetiJson);

describe('PuanOnizleme', () => {
  it('formül metnini tavanlardan önceki puanla birlikte gösterir', () => {
    render(
      <PuanOnizleme
        kuralSeti={kuralSeti}
        faaliyet={{ kod: 'A-1a', secenek: 'Q1', yazarSayisi: 4, yazarSirasi: 2, baslik: 'x' }}
      />,
    );
    const kutu = screen.getByTestId('puan-onizleme');
    expect(kutu).toHaveTextContent('tavanlardan önce');
    expect(kutu).toHaveTextContent('60 × 0,40 = 24,00');
    expect(kutu).toHaveTextContent('24');
  });

  it('motor hata verirse hata metnini gösterir', () => {
    render(<PuanOnizleme kuralSeti={kuralSeti} faaliyet={{ kod: 'A-1a', secenek: 'yok' }} />);
    expect(screen.getByTestId('puan-onizleme')).toHaveTextContent('A-1a için tanımsız seçenek: yok');
  });

  it('motorun beklenmeyen hatası formu çökertmez, uyarı olarak gösterilir', () => {
    const bozuk = { faaliyetTuru() { throw new Error('Rol tablosu eksik'); } };
    render(<PuanOnizleme kuralSeti={bozuk} faaliyet={{ kod: 'K-3' }} />);
    expect(screen.getByTestId('puan-onizleme')).toHaveTextContent('Rol tablosu eksik');
  });

  it('tanımsız kodda hata metnini gösterir', () => {
    render(<PuanOnizleme kuralSeti={kuralSeti} faaliyet={{ kod: 'Z-9' }} />);
    expect(screen.getByTestId('puan-onizleme')).toHaveTextContent('Bilinmeyen faaliyet kodu: Z-9');
  });
});
