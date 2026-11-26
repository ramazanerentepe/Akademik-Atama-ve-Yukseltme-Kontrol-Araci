import {
  Button, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tooltip, Typography,
} from '@mui/material';
import { tarihYaz } from '../tarih.js';
import { sayiMetni } from './SayiMetni.jsx';

const TUR_YOK_MESAJI = 'Bu tür artık kural setinde yok; silebilirsiniz';
const TARIHSIZ_UYARI = 'Tarih girilmedi — tarih sınırlı koşullarda sayılmaz';

/**
 * Eklenen faaliyetler: kod, başlık, tarih ve tavan sonrası puan; düzenle ve sil işlemleriyle.
 * Tavanla kırpılan satırda ⓘ simgesi ve not görünür.
 * @param {{
 *   faaliyetler: any[], rapor: any|null,
 *   bilinenKodlar?: Set<string>,  // verilirse bu kümede olmayan türün Düzenle düğmesi pasif olur
 *   onDuzenle: (faaliyet: any) => void, onSil: (faaliyet: any) => void,
 * }} props
 */
export default function FaaliyetTablosu({ faaliyetler, rapor, bilinenKodlar, onDuzenle, onSil }) {
  const puanlar = new Map((rapor?.faaliyetler ?? []).map((s) => [s.id, s]));
  const uyarilar = new Map((rapor?.uyarilar ?? []).map((u) => [u.faaliyetId, u.mesaj]));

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
        <TableBody>
          {faaliyetler.map((f) => {
            const satir = puanlar.get(f.id);
            const uyari = uyarilar.get(f.id);
            return (
              <TableRow key={f.id}>
                <TableCell>{f.kod}</TableCell>
                <TableCell>{f.baslik}</TableCell>
                <TableCell>
                  {tarihYaz(f.tarih)}
                  {!f.tarih && (
                    <Typography variant="caption" color="warning.main" component="div">
                      {TARIHSIZ_UYARI}
                    </Typography>
                  )}
                </TableCell>
                <TableCell align="right">
                  {satir ? <span>{sayiMetni(satir.puan)}</span> : <span>—</span>}
                  {satir && satir.notlar.length > 0 && (
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      component="div"
                      data-testid="tavan-notu"
                    >
                      {`ⓘ ${satir.notlar.join(' ')}`}
                    </Typography>
                  )}
                  {uyari && (
                    <Typography variant="caption" color="warning.main" component="div">
                      {uyari}
                    </Typography>
                  )}
                </TableCell>
                <TableCell align="right">
                  {bilinenKodlar && !bilinenKodlar.has(f.kod) ? (
                    <Tooltip title={TUR_YOK_MESAJI}>
                      <span>
                        <Button size="small" disabled aria-label={`Düzenle: ${f.baslik}`}>
                          Düzenle
                        </Button>
                      </span>
                    </Tooltip>
                  ) : (
                    <Button size="small" aria-label={`Düzenle: ${f.baslik}`} onClick={() => onDuzenle(f)}>
                      Düzenle
                    </Button>
                  )}
                  <Button size="small" color="error" aria-label={`Sil: ${f.baslik}`} onClick={() => onSil(f)}>
                    Sil
                  </Button>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
