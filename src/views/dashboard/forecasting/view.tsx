'use client';

import type { ChartData, ChartOptions } from 'chart.js';

import { useState, useEffect } from 'react';
import { useSetState } from 'minimal-shared/hooks';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Stack from '@mui/material/Stack';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import Divider from '@mui/material/Divider';
import Tooltip from '@mui/material/Tooltip';

import {
   Chart as ChartJS,
   CategoryScale,
   LinearScale,
   BarElement,
   Title,
   Tooltip as ChartTooltip,
   Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';

import { paths } from 'src/routes/al/paths';
import { DashboardContent } from 'src/layouts/dashboard';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import { LoadingScreen } from 'src/components/loading-screen';
import { Iconify } from 'src/components/iconify';
import { toast } from 'src/components/snackbar';

import useCityStore from 'src/stores/city';
import useProvinceStore from 'src/stores/province';
import useInstansiStore from 'src/stores/instansi';
import useCrimeTypeStore from 'src/stores/crime-type';
import useForecastStore from 'src/stores/forecast';

import { generateForecastPDF } from './pdf-generator';
import { Field } from 'src/components/hook-form';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import { Dayjs } from 'dayjs';

// Register ChartJS components
ChartJS.register(CategoryScale, LinearScale, BarElement, Title, ChartTooltip, Legend);

// ----------------------------------------------------------------------

type TimeSeriesPoint = {
   year: number;
   month: number;
   value: number;
   label: string;
};

type ForecastData = {
   historical: TimeSeriesPoint[];
   forecast: TimeSeriesPoint[];
   mae: number;
   rmse: number;
   parameters: {
      method: string;
      window_size: number;
      data_points: number;
      forecast_points: number;
   };
   filters: {
      year: number;
      month: number;
      city_id: string;
      province_id: string;
      instansi_id: string;
      forecast_months: number;
   };
   aic?: number;
   bic?: number;
   scaler_min?: number;
   scaler_max?: number;
};

// ----------------------------------------------------------------------

export function ForecastingView() {
   const [loading, setLoading] = useState(false);
   const [errorMessage, setErrorMessage] = useState<string | null>(null);
   const [cityOptions, setCityOptions] = useState<any[]>([]);
   const [provinceOptions, setProvinceOptions] = useState<any[]>([]);
   const [instansiOptions, setInstansiOptions] = useState<any[]>([]);
   const [crimeTypeOptions, setCrimeTypeOptions] = useState<any[]>([]);

   const { cities, all: getCities } = useCityStore();
   const { provinces, all: getProvinces } = useProvinceStore();
   const { instansis, all: getInstansis } = useInstansiStore();
   const { crimeTypes, all: getCrimeTypes } = useCrimeTypeStore();
   const { forecastData, getForecast, clearForecast } = useForecastStore();

   const filters = useSetState<{
      from_date: Date | Dayjs | undefined;
      to_date: Date | Dayjs | undefined;
      city_id: string;
      province_id: string;
      instansi_id: string;
      crime_type_id: string;
      forecast_months: number;
      log_transform: boolean;
      cap_outlier: boolean;
      method: string;
   }>({
      from_date: undefined,
      to_date: undefined,
      city_id: '',
      province_id: '',
      instansi_id: '',
      crime_type_id: '',
      forecast_months: 12,
      log_transform: false,
      cap_outlier: false,
      method: 'auto',
   });

   const { state: currentFilters, setState: updateFilters } = filters;

   // Load options
   useEffect(() => {
      getCities({ limit: 1000 });
      getProvinces({ limit: 100 });
      getInstansis({ limit: 1000 });
      getCrimeTypes({ limit: 100 });
   }, []);

   useEffect(() => {
      if (cities && cities.length > 0) {
         setCityOptions(cities);
      }
   }, [cities]);

   useEffect(() => {
      if (provinces && provinces.length > 0) {
         setProvinceOptions(provinces);
      }
   }, [provinces]);

   useEffect(() => {
      if (instansis && instansis.length > 0) {
         setInstansiOptions(instansis);
      }
   }, [instansis]);

   useEffect(() => {
      if (crimeTypes && crimeTypes.length > 0) {
         setCrimeTypeOptions(crimeTypes);
      }
   }, [crimeTypes]);

   const handleFetchForecast = async () => {
      setLoading(true);
      setErrorMessage(null); // Reset error message
      try {
         const params = {
            from_date: currentFilters.from_date
               ? currentFilters.from_date.toISOString().split('T')[0]
               : undefined,
            to_date: currentFilters.to_date
               ? currentFilters.to_date.toISOString().split('T')[0]
               : undefined,
            city_id: currentFilters.city_id || undefined,
            province_id: currentFilters.province_id || undefined,
            instansi_id: currentFilters.instansi_id || undefined,
            crime_type_id: currentFilters.crime_type_id || undefined,
            forecast_months: currentFilters.forecast_months,
            log_transform: currentFilters.log_transform,
            cap_outlier: currentFilters.cap_outlier,
            method: currentFilters.method,
         };

         const result = await getForecast(params);

         if (result.success) {
            toast.success('Forecast generated successfully!');
         } else {
            // Check for insufficient data message
            if (result.message && result.message.includes('30 data points')) {
               setErrorMessage(result.message);
               clearForecast(); // Clear existing data to show the warning
            } else {
               toast.error(result.message || 'Failed to generate forecast');
            }
         }
      } catch (error) {
         console.error('Error fetching forecast:', error);
         toast.error('An error occurred while fetching forecast data');
      } finally {
         setLoading(false);
      }
   };

   const handleReset = () => {
      updateFilters({
         from_date: new Date(),
         to_date: new Date(),
         city_id: '',
         province_id: '',
         instansi_id: '',
         crime_type_id: '',
         forecast_months: 12,
         log_transform: false,
         cap_outlier: false,
         method: 'auto',
      });
      clearForecast();
      setErrorMessage(null); // Clear error message on reset
   };

   const handleDownloadPDF = () => {
      if (!forecastData) {
         toast.error('No forecast data available');
         return;
      }

      try {
         generateForecastPDF(forecastData, currentFilters, {
            cityOptions,
            provinceOptions,
            instansiOptions,
         });
         toast.success('PDF downloaded successfully!');
      } catch (error) {
         console.error('Error generating PDF:', error);
         toast.error('Failed to generate PDF');
      }
   };

   // Prepare chart data
   const chartData: ChartData<'bar'> = {
      labels: [
         ...(forecastData?.historical.map((p) => p.label) || []),
         ...(forecastData?.forecast.map((p) => p.label) || []),
      ],
      datasets: [
         {
            label: 'Historical Data',
            data: [
               ...(forecastData?.historical.map((p) => p.value) || []),
               ...Array(forecastData?.forecast.length || 0).fill(null),
            ],
            backgroundColor: 'rgba(54, 162, 235, 0.6)',
            borderColor: 'rgba(54, 162, 235, 1)',
            borderWidth: 1,
         },
         {
            label: 'Forecast',
            data: [
               ...Array(forecastData?.historical.length || 0).fill(null),
               ...(forecastData?.forecast.map((p) => p.value) || []),
            ],
            backgroundColor: 'rgba(255, 99, 132, 0.6)',
            borderColor: 'rgba(255, 99, 132, 1)',
            borderWidth: 1,
         },
      ],
   };

   const chartOptions: ChartOptions<'bar'> = {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
         legend: {
            position: 'top' as const,
         },
         title: {
            display: true,
            text: 'Crime Forecasting - Historical vs Predicted',
         },
      },
      scales: {
         y: {
            beginAtZero: true,
            title: {
               display: true,
               text: 'Crime Count',
            },
         },
         x: {
            title: {
               display: true,
               text: 'Time Period',
            },
         },
      },
   };

   const monthOptions = [
      { value: 0, label: 'All Months' },
      { value: 1, label: 'January' },
      { value: 2, label: 'February' },
      { value: 3, label: 'March' },
      { value: 4, label: 'April' },
      { value: 5, label: 'May' },
      { value: 6, label: 'June' },
      { value: 7, label: 'July' },
      { value: 8, label: 'August' },
      { value: 9, label: 'September' },
      { value: 10, label: 'October' },
      { value: 11, label: 'November' },
      { value: 12, label: 'December' },
   ];

   return (
      <DashboardContent>
         <CustomBreadcrumbs
            heading="Crime Forecasting"
            links={[{ name: 'Dashboard', href: paths.dashboard.root }, { name: 'Forecasting' }]}
            sx={{ mb: { xs: 3, md: 5 } }}
         />

         <Stack spacing={3}>
            {/* Filters Card */}
            <Card sx={{ p: 3 }}>
               <Typography variant="h6" sx={{ mb: 2 }}>
                  Forecast Filters
               </Typography>

               <Box
                  sx={{
                     display: 'grid',
                     gap: 2,
                     gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                     mb: 2,
                  }}
               >
                  <FormControl fullWidth>
                     <DatePicker
                        name="from_date"
                        label="From Date"
                        onChange={(value, context) =>
                           updateFilters({ from_date: value ?? undefined })
                        }
                     />
                  </FormControl>

                  <FormControl fullWidth>
                     <DatePicker
                        name="to_date"
                        label="To Date"
                        onChange={(value, context) =>
                           updateFilters({ to_date: value ?? undefined })
                        }
                     />
                  </FormControl>

                  <FormControl fullWidth>
                     <InputLabel>Forecast Period</InputLabel>
                     <Select
                        value={currentFilters.forecast_months}
                        label="Forecast Period"
                        onChange={(e) =>
                           updateFilters({ forecast_months: Number(e.target.value) || 12 })
                        }
                     >
                        {[3, 6, 12, 18, 24, 36].map((months) => (
                           <MenuItem key={months} value={months}>
                              {months} Months
                           </MenuItem>
                        ))}
                     </Select>
                  </FormControl>
               </Box>

               <Box
                  sx={{
                     display: 'grid',
                     gap: 2,
                     gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                     mb: 3,
                  }}
               >
                  <FormControl fullWidth>
                     <InputLabel>Model</InputLabel>
                     <Select
                        value={currentFilters.method}
                        label="Model"
                        onChange={(e) => updateFilters({ method: e.target.value })}
                     >
                        <MenuItem value="auto">Auto (Smart Select)</MenuItem>
                        <MenuItem value="arima">ARIMA</MenuItem>
                        <MenuItem value="prophet">Prophet (Facebook)</MenuItem>
                        <MenuItem value="sma">Simple Moving Average (SMA)</MenuItem>
                     </Select>
                  </FormControl>

                  <Autocomplete
                     options={provinceOptions}
                     value={
                        provinceOptions.find((p) => p.id === currentFilters.province_id) || null
                     }
                     onChange={(event, newValue) => {
                        updateFilters({ province_id: newValue?.id || '' });
                     }}
                     getOptionLabel={(option) => option.name || ''}
                     isOptionEqualToValue={(option, value) => option.id === value.id}
                     renderInput={(params) => (
                        <TextField
                           {...params}
                           label="Filter by Province"
                           placeholder="Select province"
                        />
                     )}
                  />

                  <Autocomplete
                     options={cityOptions}
                     value={cityOptions.find((c) => c.id === currentFilters.city_id) || null}
                     onChange={(event, newValue) => {
                        updateFilters({ city_id: newValue?.id || '' });
                     }}
                     getOptionLabel={(option) => option.name || ''}
                     isOptionEqualToValue={(option, value) => option.id === value.id}
                     renderInput={(params) => (
                        <TextField {...params} label="Filter by City" placeholder="Select city" />
                     )}
                  />

                  <Autocomplete
                     options={instansiOptions}
                     value={
                        instansiOptions.find((i) => i.id === currentFilters.instansi_id) || null
                     }
                     onChange={(event, newValue) => {
                        updateFilters({ instansi_id: newValue?.id || '' });
                     }}
                     getOptionLabel={(option) => option.title || ''}
                     isOptionEqualToValue={(option, value) => option.id === value.id}
                     renderInput={(params) => (
                        <TextField
                           {...params}
                           label="Filter by Instansi"
                           placeholder="Select instansi"
                        />
                     )}
                  />

                  <Autocomplete
                     options={crimeTypeOptions}
                     value={
                        crimeTypeOptions.find((ct) => ct.id === currentFilters.crime_type_id) ||
                        null
                     }
                     onChange={(event, newValue) => {
                        updateFilters({ crime_type_id: newValue?.id || '' });
                     }}
                     getOptionLabel={(option) => option.name || ''}
                     isOptionEqualToValue={(option, value) => option.id === value.id}
                     renderInput={(params) => (
                        <TextField
                           {...params}
                           label="Filter by Crime Type"
                           placeholder="Select crime type"
                        />
                     )}
                  />
               </Box>

               <Divider sx={{ mb: 2 }} />

               <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} sx={{ mb: 3 }}>
                  <FormControlLabel
                     control={
                        <Switch
                           checked={currentFilters.log_transform}
                           onChange={(e) => updateFilters({ log_transform: e.target.checked })}
                        />
                     }
                     label={
                        <Stack direction="row" alignItems="center" spacing={0.5}>
                           <Typography variant="body2">Apply Log Transform</Typography>
                           <Tooltip title="Applies Log(1+x) to handle skewness and stabilize variance">
                              <Iconify
                                 icon="solar:info-circle-bold"
                                 width={16}
                                 sx={{ color: 'text.disabled' }}
                              />
                           </Tooltip>
                        </Stack>
                     }
                  />

                  <FormControlLabel
                     control={
                        <Switch
                           checked={currentFilters.cap_outlier}
                           onChange={(e) => updateFilters({ cap_outlier: e.target.checked })}
                        />
                     }
                     label={
                        <Stack direction="row" alignItems="center" spacing={0.5}>
                           <Typography variant="body2">Apply Outlier Capping (IQR)</Typography>
                           <Tooltip title="Caps extreme values based on Interquartile Range">
                              <Iconify
                                 icon="solar:info-circle-bold"
                                 width={16}
                                 sx={{ color: 'text.disabled' }}
                              />
                           </Tooltip>
                        </Stack>
                     }
                  />
               </Stack>

               <Stack direction="row" spacing={2}>
                  <Button
                     variant="contained"
                     onClick={handleFetchForecast}
                     disabled={loading}
                     startIcon={<Iconify icon="solar:chart-2-bold" />}
                  >
                     Generate Forecast
                  </Button>
                  <Button variant="outlined" onClick={handleReset} disabled={loading}>
                     Reset Filters
                  </Button>
                  {forecastData && (
                     <Button
                        variant="contained"
                        color="error"
                        onClick={handleDownloadPDF}
                        startIcon={<Iconify icon="solar:file-download-bold" />}
                     >
                        Download PDF Report
                     </Button>
                  )}
               </Stack>
            </Card>

            {/* Loading State */}
            {loading && <LoadingScreen />}

            {/* Error / Warning State */}
            {errorMessage && !loading && (
               <Card
                  sx={{
                     p: 5,
                     textAlign: 'center',
                     bgcolor: 'warning.lighter',
                     color: 'warning.darker',
                  }}
               >
                  <Iconify
                     icon="solar:shield-warning-bold-duotone"
                     width={64}
                     sx={{ mx: 'auto', mb: 2, color: 'warning.main' }}
                  />
                  <Typography variant="h6" sx={{ mb: 1 }}>
                     Insufficient Data Points
                  </Typography>
                  <Typography variant="body2">
                     Data point kurang dari 30, tidak mencukupi untuk forecasting.
                  </Typography>
                  <Typography variant="body2" sx={{ fontWeight: 'bold', mt: 1 }}>
                     Silahkan sesuaikan filter (perluas rentang waktu) atau input data kembali.
                  </Typography>
               </Card>
            )}

            {/* Chart Card */}
            {forecastData && !loading && !errorMessage && (
               <Card sx={{ p: 3 }}>
                  <Typography variant="h6" sx={{ mb: 2 }}>
                     Forecast Results
                  </Typography>

                  <Box sx={{ height: 400, mb: 3 }}>
                     <Bar data={chartData} options={chartOptions} />
                  </Box>

                  <Stack spacing={2}>
                     <Alert severity="info">
                        <Typography variant="subtitle2">Model Information</Typography>
                        <Typography variant="body2">
                           Method: {forecastData.parameters.method}
                        </Typography>
                        <Typography variant="body2">
                           Window Size: {forecastData.parameters.window_size}
                        </Typography>
                        <Typography variant="body2">
                           Historical Data Points: {forecastData.parameters.data_points}
                        </Typography>
                        <Typography variant="body2">
                           Forecast Points: {forecastData.parameters.forecast_points}
                        </Typography>
                        <Typography variant="body2">
                           AIC: {forecastData.aic?.toFixed(2) || 'N/A'} | BIC:{' '}
                           {forecastData.bic?.toFixed(2) || 'N/A'}
                        </Typography>
                        <Typography variant="body2">
                           Preprocessing:
                           {[
                              currentFilters.log_transform ? ' Log Transform' : '',
                              currentFilters.cap_outlier ? ' IQR Capping' : '',
                           ]
                              .filter(Boolean)
                              .join(' + ') || ' None'}
                        </Typography>
                     </Alert>

                     <Alert severity="success">
                        <Typography variant="subtitle2">Model Evaluation</Typography>
                        <Typography variant="body2">
                           MAE (Mean Absolute Error): {forecastData.mae.toFixed(2)}
                        </Typography>
                        <Typography variant="body2">
                           RMSE (Root Mean Squared Error): {forecastData.rmse.toFixed(2)}
                        </Typography>
                        <Typography variant="body2">
                           MAPE (Mean Absolute Percentage Error):{' '}
                           {forecastData.mape ? forecastData.mape.toFixed(2) + '%' : 'N/A'}
                        </Typography>
                        <Typography variant="caption" sx={{ display: 'block', mt: 1 }}>
                           Lower values indicate better forecast accuracy
                        </Typography>
                     </Alert>
                  </Stack>
               </Card>
            )}

            {/* No Data State */}
            {!forecastData && !loading && !errorMessage && (
               <Card sx={{ p: 5, textAlign: 'center' }}>
                  <Iconify
                     icon="solar:graph-bold-duotone"
                     width={64}
                     sx={{ mx: 'auto', mb: 2, color: 'text.disabled' }}
                  />
                  <Typography variant="h6" color="text.secondary">
                     No Forecast Data
                  </Typography>
                  <Typography variant="body2" color="text.disabled">
                     Apply filters and click "Generate Forecast" to view predictions
                  </Typography>
               </Card>
            )}
         </Stack>
      </DashboardContent>
   );
}
