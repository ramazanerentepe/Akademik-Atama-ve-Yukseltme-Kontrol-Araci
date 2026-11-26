import { Typography } from '@mui/material';

/** Yönetim ekranları eklenene kadar gösterilen geçici sayfa. */
export default function AdminYerTutucu({ baslik }) {
  return (
    <Typography variant="h5" component="h1">
      {baslik}
    </Typography>
  );
}
