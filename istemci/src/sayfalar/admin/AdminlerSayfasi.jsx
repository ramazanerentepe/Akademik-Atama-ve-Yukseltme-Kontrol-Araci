import { useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  Stack, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAdminIstek } from '../../api/kancalar.js';
import { useAdminBildirim } from '../../api/adminBildirim.js';
import { tarihYaz } from '../../tarih.js';
import { hataMetni, ZEBRA } from './yardimcilar.js';
import { sifreHatasi } from './sifreKurali.js';

const ANAHTAR = ['admin-adminler'];

/** Yeni admin penceresi: ad, e-posta ve geçici şifre (+ tekrar). */
function AdminEkleDialog({ acik, kapat, ekle }) {
  const [adSoyad, setAdSoyad] = useState('');
  const [eposta, setEposta] = useState('');
  const [sifre, setSifre] = useState('');
  const [tekrar, setTekrar] = useState('');
  const [denendi, setDenendi] = useState(false);
  const [sunucuHatasi, setSunucuHatasi] = useState('');
  const [gonderiliyor, setGonderiliyor] = useState(false);

  const adHatasi = adSoyad.trim() ? '' : 'Ad soyad girin';
  const epostaHatasi = /^\S+@\S+\.\S+$/.test(eposta.trim()) ? '' : 'Geçerli bir e-posta girin';
  const sifreHata = sifreHatasi(sifre, eposta) ?? '';
  const tekrarHatasi = tekrar !== sifre ? 'Şifreler eşleşmiyor' : '';
  const gecerli = !adHatasi && !epostaHatasi && !sifreHata && !tekrarHatasi;

  async function gonder(olay) {
    olay.preventDefault();
    setDenendi(true);
    setSunucuHatasi('');
    if (!gecerli) return;
    setGonderiliyor(true);
    try {
      await ekle({ adSoyad: adSoyad.trim(), eposta: eposta.trim(), sifre });
      kapat();
    } catch (err) {
      setSunucuHatasi(hataMetni(err));
    } finally {
      setGonderiliyor(false);
    }
  }

  return (
    <Dialog open={acik} onClose={gonderiliyor ? undefined : kapat} fullWidth maxWidth="sm" aria-labelledby="admin-ekle-baslik">
      <form onSubmit={gonder} noValidate>
        <DialogTitle id="admin-ekle-baslik">Admin ekle</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <DialogContentText>
              Geçici şifreyi yeni admine güvenli bir kanaldan iletin ve ilk girişte Hesabım sayfasından değiştirmesini önerin.
            </DialogContentText>
            {sunucuHatasi && <Alert severity="error">{sunucuHatasi}</Alert>}
            <TextField
              label="Ad soyad"
              value={adSoyad}
              onChange={(e) => setAdSoyad(e.target.value)}
              autoComplete="off"
              error={denendi && Boolean(adHatasi)}
              helperText={denendi ? adHatasi : ''}
            />
            <TextField
              label="E-posta"
              type="email"
              value={eposta}
              onChange={(e) => setEposta(e.target.value)}
              autoComplete="off"
              error={denendi && Boolean(epostaHatasi)}
              helperText={denendi ? epostaHatasi : ''}
            />
            <TextField
              label="Geçici şifre"
              type="password"
              value={sifre}
              onChange={(e) => setSifre(e.target.value)}
              autoComplete="new-password"
              error={denendi && Boolean(sifreHata)}
              helperText={denendi && sifreHata ? sifreHata : 'En az 12 karakter; en az bir harf ve bir rakam içermeli.'}
            />
            <TextField
              label="Geçici şifre (tekrar)"
              type="password"
              value={tekrar}
              onChange={(e) => setTekrar(e.target.value)}
              autoComplete="new-password"
              error={denendi && Boolean(tekrarHatasi)}
              helperText={denendi ? tekrarHatasi : ''}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={kapat} disabled={gonderiliyor}>
            Vazgeç
          </Button>
          <Button type="submit" variant="contained" disabled={gonderiliyor}>
            Ekle
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}

/** Adminleri listeler; ekleme ve aktif/pasif yapma işlemlerini sunar. */
export default function AdminlerSayfasi() {
  const istek = useAdminIstek();
  const istemci = useQueryClient();
  const { bildir } = useAdminBildirim();
  const ben = useQuery({ queryKey: ['admin-ben'], queryFn: () => istek('/api/admin/ben') });
  const liste = useQuery({ queryKey: ANAHTAR, queryFn: () => istek('/api/admin/adminler') });
  const [ekleAcik, setEkleAcik] = useState(false);
  // Onay penceresinin hedefi açık/kapalı durumdan ayrı tutulur: kapanma animasyonunda içerik dolu kalır.
  const [hedef, setHedef] = useState(/** @type {any} */ (null));
  const [onayAcik, setOnayAcik] = useState(false);
  const [islemHatasi, setIslemHatasi] = useState('');

  const ekle = useMutation({
    mutationFn: (/** @type {unknown} */ govde) => istek('/api/admin/adminler', { method: 'POST', govde }),
    onSuccess: () => {
      bildir('Admin eklendi');
      istemci.invalidateQueries({ queryKey: ANAHTAR });
    },
  });
  const aktiflik = useMutation({
    mutationFn: (/** @type {{ id: number, aktif: boolean }} */ { id, aktif }) =>
      istek(`/api/admin/adminler/${id}`, { method: 'PATCH', govde: { aktif } }),
    onSuccess: (_y, { aktif }) => {
      bildir(aktif ? 'Admin etkinleştirildi' : 'Admin pasifleştirildi');
      istemci.invalidateQueries({ queryKey: ANAHTAR });
    },
  });

  async function aktiflikAyarla(admin, aktif) {
    if (!admin) return;
    setIslemHatasi('');
    try {
      await aktiflik.mutateAsync({ id: admin.id, aktif });
    } catch (err) {
      setIslemHatasi(hataMetni(err));
    }
  }

  const adminler = liste.data ?? [];
  const aktifSayisi = adminler.filter((a) => a.aktif).length;

  function neden(admin) {
    if (ben.data && admin.id === ben.data.id) return 'Kendi hesabınız';
    if (admin.aktif && aktifSayisi <= 1) return 'Son aktif admin';
    return '';
  }

  return (
    <Stack spacing={2}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
        <Typography variant="h5" component="h1">
          Adminler
        </Typography>
        <Button variant="contained" onClick={() => setEkleAcik(true)}>
          Admin ekle
        </Button>
      </Stack>
      {liste.isPending && <CircularProgress aria-label="Yükleniyor" />}
      {liste.error && (
        <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => liste.refetch()}>Yeniden dene</Button>}>
          {hataMetni(liste.error)}
        </Alert>
      )}
      {islemHatasi && <Alert severity="error" onClose={() => setIslemHatasi('')}>{islemHatasi}</Alert>}
      {liste.data && (
        <Box sx={{ overflow: 'auto' }}>
          <Table size="small" sx={ZEBRA} aria-label="Adminler">
            <TableHead>
              <TableRow>
                <TableCell>Ad soyad</TableCell>
                <TableCell>E-posta</TableCell>
                <TableCell>Durum</TableCell>
                <TableCell>Oluşturma tarihi</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {adminler.map((admin) => {
                const sebep = neden(admin);
                return (
                  <TableRow key={admin.id}>
                    <TableCell>{admin.adSoyad}</TableCell>
                    <TableCell>{admin.eposta}</TableCell>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Switch
                        checked={admin.aktif}
                        disabled={!ben.data || Boolean(sebep) || aktiflik.isPending}
                        onChange={(e) => (e.target.checked ? aktiflikAyarla(admin, true) : (setHedef(admin), setOnayAcik(true)))}
                        inputProps={{ 'aria-label': `${admin.adSoyad} aktif` }}
                      />
                      {admin.aktif ? 'Aktif' : 'Pasif'}
                      {sebep && (
                        <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>
                          ({sebep})
                        </Typography>
                      )}
                    </TableCell>
                    <TableCell>{tarihYaz(admin.olusturmaTarihi)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Box>
      )}
      <AdminEkleDialog
        key={ekleAcik ? 'acik' : 'kapali'}
        acik={ekleAcik}
        kapat={() => setEkleAcik(false)}
        ekle={(govde) => ekle.mutateAsync(govde)}
      />
      <Dialog open={onayAcik} onClose={() => setOnayAcik(false)} aria-labelledby="pasif-baslik">
        <DialogTitle id="pasif-baslik">{hedef?.adSoyad} pasifleştirilsin mi?</DialogTitle>
        <DialogContent>
          <DialogContentText>Açık oturumları kapanır.</DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOnayAcik(false)}>Vazgeç</Button>
          <Button
            color="error"
            variant="contained"
            disabled={aktiflik.isPending}
            onClick={() => {
              if (!hedef || !onayAcik) return;
              setOnayAcik(false);
              aktiflikAyarla(hedef, false);
            }}
          >
            Pasifleştir
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
