import { useState } from 'react';
import {
  AppBar, Box, Divider, Drawer, IconButton, List, ListItemButton, ListItemIcon, ListItemText, Toolbar,
  Typography, useMediaQuery, useTheme,
} from '@mui/material';
import MenuIcon from '@mui/icons-material/Menu';
import ScoreOutlinedIcon from '@mui/icons-material/ScoreOutlined';
import TableChartOutlinedIcon from '@mui/icons-material/TableChartOutlined';
import VerticalAlignTopIcon from '@mui/icons-material/VerticalAlignTop';
import RuleIcon from '@mui/icons-material/Rule';
import GroupOutlinedIcon from '@mui/icons-material/GroupOutlined';
import ManageAccountsOutlinedIcon from '@mui/icons-material/ManageAccountsOutlined';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import LogoutIcon from '@mui/icons-material/Logout';
import { Link as YonlendirmeBagi, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAdminOturum } from '../../api/kancalar.js';

const MENU = [
  { yol: '/admin/puanlar', etiket: 'Puanlar', Ikon: ScoreOutlinedIcon },
  { yol: '/admin/ek1', etiket: 'Ek-1', Ikon: TableChartOutlinedIcon },
  { yol: '/admin/tavanlar', etiket: 'Tavanlar', Ikon: VerticalAlignTopIcon },
  { yol: '/admin/kosullar', etiket: 'Koşullar', Ikon: RuleIcon },
  { yol: '/admin/adminler', etiket: 'Adminler', Ikon: GroupOutlinedIcon },
  { yol: '/admin/hesabim', etiket: 'Hesabım', Ikon: ManageAccountsOutlinedIcon },
];

const GENISLIK = 240;

/** Yönetim alanının iskeleti: geniş ekranda kalıcı, dar ekranda geçici açılan yan menü. */
export default function AdminDuzen() {
  const { cikisYap } = useAdminOturum();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const tema = useTheme();
  const genis = useMediaQuery(tema.breakpoints.up('md'));
  const [acik, setAcik] = useState(false);

  function cik() {
    cikisYap();
    navigate('/admin/giris', { replace: true });
  }

  const menu = (
    <Box component="nav" aria-label="Yönetim menüsü" sx={{ width: GENISLIK }}>
      <Toolbar>
        <Typography variant="subtitle1" component="p" sx={{ fontWeight: 700, color: 'primary.main' }}>
          Yönetim
        </Typography>
      </Toolbar>
      <List>
        {MENU.map(({ yol, etiket, Ikon }) => {
          const etkin = pathname === yol;
          return (
            <ListItemButton
              key={yol}
              component={YonlendirmeBagi}
              to={yol}
              selected={etkin}
              aria-current={etkin ? 'page' : undefined}
              onClick={() => setAcik(false)}
            >
              <ListItemIcon sx={{ minWidth: 40 }}>
                <Ikon color={etkin ? 'primary' : 'inherit'} />
              </ListItemIcon>
              <ListItemText primary={etiket} primaryTypographyProps={{ fontWeight: etkin ? 700 : 500 }} />
            </ListItemButton>
          );
        })}
      </List>
      <Divider />
      <List>
        <ListItemButton component={YonlendirmeBagi} to="/">
          <ListItemIcon sx={{ minWidth: 40 }}>
            <HomeOutlinedIcon />
          </ListItemIcon>
          <ListItemText primary="Siteye dön" />
        </ListItemButton>
        <ListItemButton onClick={cik}>
          <ListItemIcon sx={{ minWidth: 40 }}>
            <LogoutIcon />
          </ListItemIcon>
          <ListItemText primary="Çıkış" />
        </ListItemButton>
      </List>
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default' }}>
      {genis ? (
        <Drawer
          variant="permanent"
          sx={{ width: GENISLIK, flexShrink: 0, '& .MuiDrawer-paper': { width: GENISLIK, boxSizing: 'border-box' } }}
        >
          {menu}
        </Drawer>
      ) : (
        <>
          <AppBar position="fixed" color="primary">
            <Toolbar>
              <IconButton color="inherit" edge="start" aria-label="Menüyü aç" onClick={() => setAcik(true)} sx={{ mr: 1 }}>
                <MenuIcon />
              </IconButton>
              <Typography variant="h6" component="p">
                Yönetim
              </Typography>
            </Toolbar>
          </AppBar>
          <Drawer variant="temporary" open={acik} onClose={() => setAcik(false)} ModalProps={{ keepMounted: false }}>
            {menu}
          </Drawer>
        </>
      )}
      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, md: 4 } }}>
        {!genis && <Toolbar />}
        <Outlet />
      </Box>
    </Box>
  );
}
