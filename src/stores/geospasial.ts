import { create } from 'zustand';
import axiosInstance, { endpoints } from 'src/lib/axios';
import { protectedApi } from 'src/lib/al/axios';

// ----------------------------------------------------------------------

export type LocationStat = {
   city_name: string;
   province_name: string;
   total_crimes: number;
   lat: number;
   lng: number;
};

type GeospasialState = {
   data: LocationStat[];
   loading: boolean;
   error: string | null;

   getGeospasialData: () => Promise<void>;
};

export const useGeospasialStore = create<GeospasialState>((set) => ({
   data: [],
   loading: false,
   error: null,

   getGeospasialData: async () => {
      set({ loading: true, error: null });
      try {
         const response = await protectedApi.get('geospasial');
         set({ data: response.data.data, loading: false });
      } catch (error) {
         console.error(error);
         set({ error: 'Failed to fetch geospatial data', loading: false });
      }
   },
}));
