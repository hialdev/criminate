'use client';

import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, CircleMarker } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';

import { DashboardContent } from 'src/layouts/dashboard';
import { useGeospasialStore } from 'src/stores/geospasial';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { paths } from 'src/routes/al/paths';

// Fix Leaflet Default Icon issue in Next.js
// @ts-ignore
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
   iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
   iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
   shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
});

// ----------------------------------------------------------------------

export default function GeospasialView() {
   const theme = useTheme();
   const { data, loading, getGeospasialData } = useGeospasialStore();
   const [mounted, setMounted] = useState(false);

   useEffect(() => {
      getGeospasialData();
      setMounted(true);
   }, [getGeospasialData]);

   if (!mounted) return null;

   return (
      <DashboardContent maxWidth="xl">
         <CustomBreadcrumbs
            heading="Geospasial Kriminalitas"
            links={[{ name: 'Dashboard', href: paths.dashboard.geospasial }, { name: 'Geospasial' }]}
            sx={{ mb: { xs: 3, md: 5 } }}
         />

         <Card sx={{ height: 600, width: '100%', position: 'relative', overflow: 'hidden' }}>
            <MapContainer center={[-2.5, 118]} zoom={5} style={{ height: '100%', width: '100%' }}>
               <TileLayer
                  attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                  url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
               />

               {data.map((loc, index) => {
                  // Determine color based on intensity
                  let color = theme.palette.success.main;
                  if (loc.total_crimes > 100) color = theme.palette.error.main;
                  else if (loc.total_crimes > 50) color = theme.palette.warning.main;

                  return (
                     <CircleMarker
                        key={`${loc.city_name}-${index}`}
                        center={[loc.lat, loc.lng]}
                        pathOptions={{ color: color, fillColor: color, fillOpacity: 0.6 }}
                        radius={Math.max(10, Math.min(loc.total_crimes / 5, 30))} // Dynamic size
                     >
                        <Popup>
                           <Box>
                              <Typography variant="subtitle2">{loc.city_name}</Typography>
                              <Typography variant="caption" color="text.secondary">
                                 {loc.province_name}
                              </Typography>
                              <Typography variant="body2" sx={{ mt: 1 }}>
                                 Total Kriminalitas: <b>{loc.total_crimes}</b>
                              </Typography>
                           </Box>
                        </Popup>
                     </CircleMarker>
                  );
               })}
            </MapContainer>

            {loading && (
               <Box
                  sx={{
                     position: 'absolute',
                     top: 0,
                     left: 0,
                     right: 0,
                     bottom: 0,
                     display: 'flex',
                     alignItems: 'center',
                     justifyContent: 'center',
                     bgcolor: 'rgba(255,255,255,0.7)',
                     zIndex: 1000,
                  }}
               >
                  <Typography>Loading map data...</Typography>
               </Box>
            )}
         </Card>
      </DashboardContent>
   );
}
