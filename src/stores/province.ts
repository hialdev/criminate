import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { protectedApi } from '../lib/al/axios';

export interface ProvinceData {
   id?: string;
   name: string;
   created_at?: string;
   updated_at?: string;
}

interface ProvinceState {
   provinces: ProvinceData[];

   all: (params?: any) => Promise<any>;
   detail: ({ id }: { id: string }) => Promise<any>;
   add: (data: ProvinceData) => Promise<any>;
   update: ({ id, data }: { id: string; data: ProvinceData }) => Promise<any>;
   delete: ({ id }: { id: string }) => Promise<any>;
}

const useProvinceStore = create<ProvinceState>()(
   persist(
      (set, get) => ({
         provinces: [],
         all: async (params?: any) => {
            const queryParams = new URLSearchParams();

            if (params) {
               if (params.page !== undefined) queryParams.append('page', params.page.toString());
               if (params.limit !== undefined) queryParams.append('limit', params.limit.toString());
               if (params.search !== undefined) queryParams.append('search', params.search);
               if (params.sort !== undefined) queryParams.append('sort', params.sort);
               if (params.order !== undefined) queryParams.append('order', params.order);
            }

            const queryString = queryParams.toString();
            const url = queryString ? `/provinces?${queryString}` : '/provinces';

            const response = await protectedApi.get(url);
            if (response.data.success && response.data.data) {
               set({ provinces: response.data.data.provinces || response.data.data });
            }
            return response.data;
         },
         detail: async ({ id }) => {
            const response = await protectedApi.get(`/provinces/${id}`);
            return response.data;
         },
         add: async (data) => {
            const response = await protectedApi.post(`/provinces`, data);
            return response.data;
         },
         update: async ({ id, data }) => {
            const response = await protectedApi.post(`/provinces/${id}`, data);
            return response.data;
         },
         delete: async ({ id }) => {
            const response = await protectedApi.delete(`/provinces/${id}`);
            return response.data;
         },
      }),
      {
         name: 'province-store',
         partialize: (state) => ({
            provinces: state.provinces,
         }),
      }
   )
);

export default useProvinceStore;
