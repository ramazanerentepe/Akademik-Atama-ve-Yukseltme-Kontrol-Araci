import { useMemo } from 'react';
import {
  Box, Chip, IconButton, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import NoteAddOutlinedIcon from '@mui/icons-material/NoteAddOutlined';
import { tarihYaz } from '../tarih.js';
import { sayiMetni } from './SayiMetni.jsx';

const TUR_YOK_MESAJI = 'Bu tür artık kural setinde yok; silebilirsiniz';
const TARIHSIZ_UYARI = 'Tarih girilmedi — tarih sınırlı koşullarda sayılmaz';
const DIGER = { kod: '?', ad: 'Kural setinde olmayan türler' };

const cipSx = { height: 'auto', maxWidth: '100%', '& .MuiChip-label': { whiteSpace: 'normal', py: 0.25 } };

/**
 * Eklenen faaliyetler kategoriye göre gruplanır; grup başlığında kategori toplamı yazar.
 * Satırda tavan notu ve tarihsiz uyarısı çip olarak, düzenle ve sil ikon düğmesi olarak görünür.
 * Tavanla kırpılan satırda ⓘ simgesi ve not görünür. Liste boşsa boş durum gösterilir.
 * @param {{
 *   faaliyetler: any[], rapor: any|null,
 *   kategoriler?: { kod: string, ad: string }[],
 *   turler?: { kod: string, kategori: string }[],
 *   bilinenKodlar?: Set<string>,  // verilirse bu kümede olmayan türün Düzenle düğmesi pasif olur
 *   onDuzenle: (faaliyet: any) => void, onSil: (faaliyet: any) => void,
 * }} props
 */
export default function FaaliyetTablosu({
  faaliyetler, rapor, kategoriler = [], turler = [], bilinenKodlar, onDuzenle, onSil,
}) {
  const puanlar = new Map((rapor?.faaliyetler ?? []).map((s) => [s.id, s]));
  const uyarilar = new Map((rapor?.uyarilar ?? []).map((u) => [u.faaliyetId, u.mesaj]));

  const gruplar = useMemo(() => {
    const kategoriKodu = new Map(turler.map((t) => [t.kod, t.kategori]));
    const harita = new Map();
    for (const f of faaliyetler) {
      const kod = kategoriKodu.get(f.kod) ?? DIGER.kod;
      if (!harita.has(kod)) harita.set(kod, []);
      harita.get(kod).push(f);
    }
    return [...kategoriler, DIGER]
      .filter((k) => harita.has(k.kod))
      .map((k) => ({ kategori: k, satirlar: harita.get(k.kod) }));
  }, [faaliyetler, kategoriler, turler]);

  if (faaliyetler.length === 0) {
    return (
      <Box sx={{ textAlign: 'center', py: 5, color: 'text.secondary' }}>
        <NoteAddOutlinedIcon sx={{ fontSize: 56, opacity: 0.6 }} aria-hidden="true" />
        <Typography>Henüz faaliyet eklemediniz</Typography>
        <Typography variant="body2">Yukarıdan bir faaliyet türü seçerek başlayın.</Typography>
      </Box>
    );
  }

  return (
    <TableContainer>
      <Table size="small" aria-label="Eklenen faaliyetler">
        <TableHead>
          <TableRow>
            <TableCell>Kod</TableCell>
            <TableCell>Başlık</TableCell>
            <TableCell>Tarih</TableCell>
            <TableCell align="right">Puan</TableCell>
            <TableCell align="right">İşlemler</TableCell>
          </TableRow>
        </TableHead>
        {gruplar.map(({ kategori, satirlar }) => {
          const toplam = satirlar.reduce((t, f) => t + (puanlar.get(f.id)?.puan ?? 0), 0);
          return (
            <TableBody key={kategori.kod}>
              <TableRow sx={{ bgcolor: 'action.hover' }}>
                <TableCell colSpan={5} sx={{ fontWeight: 600 }}>
                  {`${kategori.kod} — ${kategori.ad}`}
                  <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1 }}>
                    {`Kategori toplamı: ${sayiMetni(toplam)}`}
                  </Typography>
                </TableCell>
              </TableRow>
              {satirlar.map((f) => {
                const satir = puanlar.get(f.id);
                const uyari = uyarilar.get(f.id);
                const turYok = bilinenKodlar && !bilinenKodlar.has(f.kod);
                return (
                  <TableRow key={f.id}>
                    <TableCell>{f.kod}</TableCell>
                    <TableCell>
                      {f.baslik}
                      {!f.tarih && (
                        <Box sx={{ mt: 0.5 }}>
                          <Chip size="small" color="warning" variant="outlined" label={TARIHSIZ_UYARI} sx={cipSx} />
                        </Box>
                      )}
                    </TableCell>
                    <TableCell>{tarihYaz(f.tarih)}</TableCell>
                    <TableCell align="right">
                      {satir ? <span>{sayiMetni(satir.puan)}</span> : <span>—</span>}
                      {satir && satir.notlar.length > 0 && (
                        <Box sx={{ mt: 0.5 }}>
                          <Chip
                            size="small"
                            variant="outlined"
                            data-testid="tavan-notu"
                            label={`ⓘ ${satir.notlar.join(' ')}`}
                            sx={cipSx}
                          />
                        </Box>
                      )}
                      {uyari && (
                        <Box sx={{ mt: 0.5 }}>
                          <Chip size="small" color="warning" variant="outlined" label={uyari} sx={cipSx} />
                        </Box>
                      )}
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      {turYok ? (
                        <Tooltip title={TUR_YOK_MESAJI}>
                          <span>
                            <IconButton size="small" disabled aria-label={`Düzenle: ${f.baslik}`}>
                              <EditOutlinedIcon fontSize="small" />
                            </IconButton>
                          </span>
                        </Tooltip>
                      ) : (
                        <IconButton size="small" aria-label={`Düzenle: ${f.baslik}`} onClick={() => onDuzenle(f)}>
                          <EditOutlinedIcon fontSize="small" />
                        </IconButton>
                      )}
                      <IconButton size="small" color="error" aria-label={`Sil: ${f.baslik}`} onClick={() => onSil(f)}>
                        <DeleteOutlineIcon fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          );
        })}
      </Table>
    </TableContainer>
  );
}
