import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { protectedApi } from '../lib/al/axios';

export interface CrimeTypeData {
   id?: string;
   name: string;
   created_at?: string;
   updated_at?: string;
}

interface CrimeTypeState {
   crimeTypes: CrimeTypeData[];

   all: (params?: any) => Promise<any>;
   detail: ({ id }: { id: string }) => Promise<any>;
   add: (data: CrimeTypeData) => Promise<any>;
   update: ({ id, data }: { id: string; data: CrimeTypeData }) => Promise<any>;
   delete: ({ id }: { id: string }) => Promise<any>;
}

const useCrimeTypeStore = create<CrimeTypeState>()(
   persist(
      (set, get) => ({
         crimeTypes: [],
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
            const url = queryString ? `/crime-types?${queryString}` : '/crime-types';

            const response = await protectedApi.get(url);
            if (response.data.success && response.data.data) {
               set({ crimeTypes: response.data.data.crime_types || response.data.data });
            }
            return response.data;
         },
         detail: async ({ id }) => {
            const response = await protectedApi.get(`/crime-types/${id}`);
            return response.data;
         },
         add: async (data) => {
            const response = await protectedApi.post(`/crime-types`, data);
            return response.data;
         },
         update: async ({ id, data }) => {
            const response = await protectedApi.post(`/crime-types/${id}`, data);
            return response.data;
         },
         delete: async ({ id }) => {
            const response = await protectedApi.delete(`/crime-types/${id}`);
            return response.data;
         },
      }),
      {
         name: 'crime-type-store',
         partialize: (state) => ({
            crimeTypes: state.crimeTypes,
         }),
      }
   )
);

export default useCrimeTypeStore;
