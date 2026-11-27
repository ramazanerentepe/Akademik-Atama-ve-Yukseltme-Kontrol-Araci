import { useRef, useState } from 'react';
import { Button, ListItemIcon, ListItemText, Menu, MenuItem } from '@mui/material';
import AccountCircleOutlinedIcon from '@mui/icons-material/AccountCircleOutlined';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';

/**
 * "Hesap" menüsü: JSON indir, JSON yükle ve Verileri temizle. Dosya girdisi menünün dışında durur,
 * böylece menü kapanınca seçim yarıda kalmaz. `onYukle` seçilen dosyayı alır.
 */
export default function HesapMenusu({ onIndir, onYukle, onTemizle }) {
  const [capa, setCapa] = useState(null);
  const girdi = useRef(null);
  const kapat = () => setCapa(null);

  function sec(eylem) {
    return () => {
      kapat();
      eylem();
    };
  }

  function dosyaSecildi(olay) {
    const dosya = olay.target.files?.[0];
    olay.target.value = '';
    if (dosya) onYukle(dosya);
  }

  return (
    <>
      <Button
        variant="outlined"
        startIcon={<AccountCircleOutlinedIcon />}
        aria-haspopup="menu"
        aria-expanded={capa ? 'true' : undefined}
        aria-controls={capa ? 'hesap-menusu' : undefined}
        onClick={(o) => setCapa(o.currentTarget)}
      >
        Hesap
      </Button>
      <Menu id="hesap-menusu" anchorEl={capa} open={Boolean(capa)} onClose={kapat}>
        <MenuItem onClick={sec(onIndir)}>
          <ListItemIcon><FileDownloadOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>JSON indir</ListItemText>
        </MenuItem>
        <MenuItem onClick={sec(() => girdi.current?.click())}>
          <ListItemIcon><UploadFileOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>JSON yükle</ListItemText>
        </MenuItem>
        <MenuItem onClick={sec(onTemizle)} sx={{ color: 'error.main' }}>
          <ListItemIcon sx={{ color: 'inherit' }}><DeleteOutlineIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Verileri temizle</ListItemText>
        </MenuItem>
      </Menu>
      <input
        ref={girdi}
        type="file"
        accept="application/json,.json"
        hidden
        data-testid="json-dosyasi"
        onChange={dosyaSecildi}
      />
    </>
  );
}
