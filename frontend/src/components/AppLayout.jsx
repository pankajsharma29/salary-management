import {
  AppBar,
  Box,
  Button,
  Container,
  Toolbar,
  Typography,
} from '@mui/material';
import { NavLink, Outlet } from 'react-router-dom';
import ApiStatus from './ApiStatus.jsx';

const NAV_ITEMS = [
  { label: 'Employees', to: '/' },
  { label: 'Insights', to: '/insights' },
];

export default function AppLayout() {
  return (
    <Box sx={{ minHeight: '100vh' }}>
      <AppBar position="static">
        <Toolbar sx={{ gap: 2 }}>
          <Typography variant="h2" component="span" sx={{ mr: 2 }}>
            ACME Salaries
          </Typography>

          {NAV_ITEMS.map((item) => (
            <Button
              key={item.to}
              color="inherit"
              component={NavLink}
              to={item.to}
              end
            >
              {item.label}
            </Button>
          ))}

          <Box sx={{ flexGrow: 1 }} />
          <ApiStatus />
        </Toolbar>
      </AppBar>

      <Container component="main" maxWidth="lg" sx={{ py: 4 }}>
        <Outlet />
      </Container>
    </Box>
  );
}
