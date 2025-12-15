import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { protectedApi } from '../lib/al/axios';
import { ReactNode } from 'react';

export interface TimeSeriesPoint {
   year: number;
   month: number;
   value: number;
   label: string;
}

export interface ARIMAParameters {
   window_size: number;
   data_points: number;
   forecast_points: number;
   p: number;
   d: number;
   q: number;
   method: string;
}

export interface ConfidenceInterval {
   lower: number;
   upper: number;
}

export interface ForecastData {
   historical: TimeSeriesPoint[];
   forecast: TimeSeriesPoint[];
   mae: number;
   rmse: number;
   mape: number;
   parameters: ARIMAParameters;
   aic?: number;
   bic?: number;
   confidence_intervals?: ConfidenceInterval[];
   filters: {
      from_date: string;
      to_date: string;
      city_id: string;
      province_id: string;
      instansi_id: string;
      crime_type_id: string;
      forecast_months: number;
      log_transform: boolean;
      cap_outlier: boolean;
      method: string;
   };
}

interface ForecastState {
   forecastData: ForecastData | null;

   getForecast: (params?: any) => Promise<any>;
   clearForecast: () => void;
}

const useForecastStore = create<ForecastState>()(
   persist(
      (set, get) => ({
         forecastData: null,

         getForecast: async (params?: any) => {
            const queryParams = new URLSearchParams();

            if (params) {
               if (params.from_date !== undefined)
                  queryParams.append('from_date', params.from_date);
               if (params.to_date !== undefined) queryParams.append('to_date', params.to_date);
               if (params.city_id !== undefined) queryParams.append('city_id', params.city_id);
               if (params.province_id !== undefined)
                  queryParams.append('province_id', params.province_id);
               if (params.instansi_id !== undefined)
                  queryParams.append('instansi_id', params.instansi_id);
               if (params.crime_type_id !== undefined)
                  queryParams.append('crime_type_id', params.crime_type_id);
               if (params.forecast_months !== undefined)
                  queryParams.append('forecast_months', params.forecast_months.toString());
               if (params.log_transform !== undefined)
                  queryParams.append('log_transform', params.log_transform.toString());
               if (params.cap_outlier !== undefined)
                  queryParams.append('cap_outlier', params.cap_outlier.toString());
               if (params.method !== undefined) queryParams.append('method', params.method);
            }

            const queryString = queryParams.toString();
            const url = queryString ? `/forecast?${queryString}` : '/forecast';

            const response = await protectedApi.get(url);
            if (response.data.success && response.data.data) {
               set({ forecastData: response.data.data });
            }
            return response.data;
         },

         clearForecast: () => {
            set({ forecastData: null });
         },
      }),
      {
         name: 'forecast-store',
         partialize: (state) => ({
            forecastData: state.forecastData,
         }),
      }
   )
);

export default useForecastStore;
