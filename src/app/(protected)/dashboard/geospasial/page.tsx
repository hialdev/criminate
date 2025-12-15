'use client'

import { Box, CircularProgress } from '@mui/material';
import dynamic from 'next/dynamic';

import { CONFIG } from 'src/global-config';

// Dynamic import for NoSSR separation (Leaflet requirement)
const GeospasialView = dynamic(() => import('src/views/dashboard/geospasial/view'), {
   ssr: false,
   loading: () => (
      <Box
         sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}
      >
         <CircularProgress />
      </Box>
   ),
});

// ----------------------------------------------------------------------

export default function Page() {
   return <GeospasialView />;
}
