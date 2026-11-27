import { Button } from '@mui/material';

/** Tarayıcının yazdırma penceresini açar; yazdırma çıktısında gizlenir. */
export default function YazdirDugmesi() {
  return (
    <Button variant="contained" className="yazdirma-gizle" onClick={() => window.print()}>
      Yazdır / PDF
    </Button>
  );
}
