import { Paper, Stack, Typography } from '@mui/material';
import { useAdminGuncelle, useAdminKuralSeti } from '../../api/kancalar.js';
import { etiket } from '../../hesap/etiketler.js';
import AdminSayfa from './AdminSayfa.jsx';
import SayisalParametreDuzenleyici from './SayisalParametreDuzenleyici.jsx';

function TavanKarti({ tavan }) {
  const guncelle = useAdminGuncelle(`/api/admin/tavanlar/${tavan.id}`);
  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Stack spacing={1}>
        <Typography variant="subtitle1" component="h2">
          {tavan.tip}
        </Typography>
        {tavan.aciklama && <Typography variant="body2">{tavan.aciklama}</Typography>}
        <Typography variant="body2" color="text.secondary">
          Kapsam: {JSON.stringify(tavan.kapsam)}
          {tavan.kadro ? ` · Kadro: ${etiket('kadro', tavan.kadro)}` : ''}
        </Typography>
        <SayisalParametreDuzenleyici
          deger={tavan.parametreler}
          etiketOnEki={`Tavan ${tavan.id}`}
          onKaydet={(parametreler) => guncelle.mutateAsync({ parametreler })}
        />
      </Stack>
    </Paper>
  );
}

export default function TavanlarSayfasi() {
  const sorgu = useAdminKuralSeti();
  const tavanlar = sorgu.veri?.tavanlar ?? [];
  return (
    <AdminSayfa baslik="Tavanlar" aciklama="Puan tavanı ve üst sınır değerlerini düzenleyin." sorgu={sorgu}>
      <Stack spacing={2}>
        {tavanlar.map((t) => (
          <TavanKarti key={t.id} tavan={t} />
        ))}
      </Stack>
    </AdminSayfa>
  );
}
