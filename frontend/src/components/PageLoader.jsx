import { Box, CircularProgress } from '@mui/material';

export default function PageLoader() {
  return (
    <Box
      role="status"
      aria-label="Loading page"
      sx={{ display: 'flex', justifyContent: 'center', py: 8 }}
    >
      <CircularProgress />
    </Box>
  );
}
