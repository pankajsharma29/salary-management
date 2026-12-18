import { Chip } from '@mui/material';
import { useQuery } from '@tanstack/react-query';
import { fetchHealth } from '../api/health.js';

const STATUS_PROPS = {
  pending: { label: 'Checking API', color: 'default' },
  success: { label: 'API online', color: 'success' },
  error: { label: 'API offline', color: 'error' },
};

export default function ApiStatus() {
  const { status } = useQuery({
    queryKey: ['health'],
    queryFn: fetchHealth,
  });

  const { label, color } = STATUS_PROPS[status];

  return <Chip size="small" label={label} color={color} />;
}
