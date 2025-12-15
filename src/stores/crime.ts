import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { protectedApi } from '../lib/al/axios';
import { InstansiData } from './instansi';
import { CrimeTypeData } from './crime-type';

export interface CrimeData {
   id?: string;
   instansi_id: string;
   instansi?: InstansiData;
   crime_type_id: string;
   crime_type?: CrimeTypeData;
   count: number;
   month: number;
   year: number;
   created_at?: string;
   updated_at?: string;
}

interface CrimeState {
   crimes: CrimeData[];

   all: (params?: any) => Promise<any>;
   detail: ({ id }: { id: string }) => Promise<any>;
   add: (data: CrimeData) => Promise<any>;
   update: ({ id, data }: { id: string; data: CrimeData }) => Promise<any>;
   delete: ({ id }: { id: string }) => Promise<any>;
}

const useCrimeStore = create<CrimeState>()(
   persist(
      (set, get) => ({
         crimes: [],
         all: async (params?: any) => {
            const queryParams = new URLSearchParams();

            if (params) {
               if (params.page !== undefined) queryParams.append('page', params.page.toString());
               if (params.limit !== undefined) queryParams.append('limit', params.limit.toString());
               if (params.crime_type_ids !== undefined)
                  queryParams.append('crime_type_ids', params.crime_type_ids);
               if (params.min_count !== undefined)
                  queryParams.append('min_count', params.min_count.toString());
               if (params.max_count !== undefined)
                  queryParams.append('max_count', params.max_count.toString());
               if (params.city_id !== undefined) queryParams.append('city_id', params.city_id);
               if (params.province_id !== undefined)
                  queryParams.append('province_id', params.province_id);
               if (params.instansi_id !== undefined)
                  queryParams.append('instansi_id', params.instansi_id);
               if (params.month !== undefined) queryParams.append('month', params.month.toString());
               if (params.year !== undefined) queryParams.append('year', params.year.toString());
               if (params.sort !== undefined) queryParams.append('sort', params.sort);
               if (params.order !== undefined) queryParams.append('order', params.order);
            }

            const queryString = queryParams.toString();
            const url = queryString ? `/crimes?${queryString}` : '/crimes';

            const response = await protectedApi.get(url);
            if (response.data.success && response.data.data) {
               set({ crimes: response.data.data.crimes || response.data.data });
            }
            return response.data;
         },
         detail: async ({ id }) => {
            const response = await protectedApi.get(`/crimes/${id}`);
            return response.data;
         },
         add: async (data) => {
            const response = await protectedApi.post(`/crimes`, data);
            return response.data;
         },
         update: async ({ id, data }) => {
            const response = await protectedApi.post(`/crimes/${id}`, data);
            return response.data;
         },
         delete: async ({ id }) => {
            const response = await protectedApi.delete(`/crimes/${id}`);
            return response.data;
         },
      }),
      {
         name: 'crime-store',
         partialize: (state) => ({
            crimes: state.crimes,
         }),
      }
   )
);

export default useCrimeStore;
