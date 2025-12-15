import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { protectedApi } from '../lib/al/axios';
import { CityData } from './city';

export interface InstansiData {
   id?: string;
   image?: File | string | null;
   title: string;
   slug: string;
   city_id: string;
   city?: CityData;
   parent_instansi_id?: string | null;
   parent_instansi?: InstansiData | null;
   created_at?: string;
   updated_at?: string;
}

interface InstansiState {
   instansis: InstansiData[];

   all: (params?: any) => Promise<any>;
   detail: ({ id }: { id: string }) => Promise<any>;
   add: ({ data }: { data: InstansiData }) => Promise<any>;
   update: ({ id, data }: { id: string; data: InstansiData }) => Promise<any>;
   delete: ({ id }: { id: string }) => Promise<any>;
}

const useInstansiStore = create<InstansiState>()(
   persist(
      (set, get) => ({
         instansis: [],
         all: async (params?: any) => {
            const queryParams = new URLSearchParams();

            if (params) {
               if (params.page !== undefined) queryParams.append('page', params.page.toString());
               if (params.limit !== undefined) queryParams.append('limit', params.limit.toString());
               if (params.search !== undefined) queryParams.append('search', params.search);
               if (params.city_id !== undefined) queryParams.append('city_id', params.city_id);
               if (params.province_id !== undefined)
                  queryParams.append('province_id', params.province_id);
               if (params.has_parent !== undefined)
                  queryParams.append('has_parent', params.has_parent);
               if (params.sort !== undefined) queryParams.append('sort', params.sort);
               if (params.order !== undefined) queryParams.append('order', params.order);
            }

            const queryString = queryParams.toString();
            const url = queryString ? `/instansis?${queryString}` : '/instansis';

            const response = await protectedApi.get(url);
            if (response.data.success && response.data.data) {
               set({ instansis: response.data.data.instansis || response.data.data });
            }
            return response.data;
         },
         detail: async ({ id }) => {
            const response = await protectedApi.get(`/instansis/${id}`);
            return response.data;
         },
         add: async ({ data }) => {
            let payload: InstansiData | FormData = data;
            let config = {};

            // If image is a File, use FormData
            if (data.image instanceof File) {
               const formData = new FormData();

               if (data.title) formData.append('title', data.title);
               if (data.slug) formData.append('slug', data.slug);
               if (data.city_id) formData.append('city_id', data.city_id);
               if (data.parent_instansi_id)
                  formData.append('parent_instansi_id', data.parent_instansi_id);
               if (data.image instanceof File) {
                  formData.append('image', data.image);
               }

               payload = formData;
               config = {
                  headers: {
                     'Content-Type': 'multipart/form-data',
                  },
               };
            }

            const response = await protectedApi.post(`/instansis`, payload, config);
            return response.data;
         },
         update: async ({ id, data }) => {
            let payload: InstansiData | FormData = data;
            let config = {};

            // If image is a File, use FormData
            if (data.image instanceof File) {
               const formData = new FormData();

               if (data.title) formData.append('title', data.title);
               if (data.slug) formData.append('slug', data.slug);
               if (data.city_id) formData.append('city_id', data.city_id);
               if (data.parent_instansi_id)
                  formData.append('parent_instansi_id', data.parent_instansi_id);
               if (data.image instanceof File) {
                  formData.append('image', data.image);
               }

               payload = formData;
               config = {
                  headers: {
                     'Content-Type': 'multipart/form-data',
                  },
               };
            }

            const response = await protectedApi.post(`/instansis/${id}`, payload, config);
            return response.data;
         },
         delete: async ({ id }) => {
            const response = await protectedApi.delete(`/instansis/${id}`);
            return response.data;
         },
      }),
      {
         name: 'instansi-store',
         partialize: (state) => ({
            instansis: state.instansis,
         }),
      }
   )
);

export default useInstansiStore;
