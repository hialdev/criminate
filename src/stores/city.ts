import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { protectedApi } from '../lib/al/axios';
import { ProvinceData } from './province';

export interface CityData {
   id?: string;
   name: string;
   province_id: string;
   province?: ProvinceData;
   created_at?: string;
   updated_at?: string;
}

interface CityState {
   cities: CityData[];

   all: (params?: any) => Promise<any>;
   detail: ({ id }: { id: string }) => Promise<any>;
   add: (data: CityData) => Promise<any>;
   update: ({ id, data }: { id: string; data: CityData }) => Promise<any>;
   delete: ({ id }: { id: string }) => Promise<any>;
}

const useCityStore = create<CityState>()(
   persist(
      (set, get) => ({
         cities: [],
         all: async (params?: any) => {
            const queryParams = new URLSearchParams();

            if (params) {
               if (params.page !== undefined) queryParams.append('page', params.page.toString());
               if (params.limit !== undefined) queryParams.append('limit', params.limit.toString());
               if (params.search !== undefined) queryParams.append('search', params.search);
               if (params.province_ids !== undefined)
                  queryParams.append('province_ids', params.province_ids);
               if (params.sort !== undefined) queryParams.append('sort', params.sort);
               if (params.order !== undefined) queryParams.append('order', params.order);
            }

            const queryString = queryParams.toString();
            const url = queryString ? `/cities?${queryString}` : '/cities';

            const response = await protectedApi.get(url);
            if (response.data.success && response.data.data) {
               set({ cities: response.data.data.cities || response.data.data });
            }
            return response.data;
         },
         detail: async ({ id }) => {
            const response = await protectedApi.get(`/cities/${id}`);
            return response.data;
         },
         add: async (data) => {
            const response = await protectedApi.post(`/cities`, data);
            return response.data;
         },
         update: async ({ id, data }) => {
            const response = await protectedApi.post(`/cities/${id}`, data);
            return response.data;
         },
         delete: async ({ id }) => {
            const response = await protectedApi.delete(`/cities/${id}`);
            return response.data;
         },
      }),
      {
         name: 'city-store',
         partialize: (state) => ({
            cities: state.cities,
         }),
      }
   )
);

export default useCityStore;
