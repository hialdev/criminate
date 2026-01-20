import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { protectedApi } from 'src/lib/al/axios';

interface UserPermissionState {
   permissions: string[];
   isLoading: boolean;
   fetchPermissions: () => Promise<void>;
   clearPermissions: () => void;
}

const useUserPermissionStore = create<UserPermissionState>()(
   persist(
      (set) => ({
         permissions: [],
         isLoading: false,

         fetchPermissions: async () => {
            set({ isLoading: true });
            try {
               const response = await protectedApi.get('/me/permissions');
               if (response.data.success && response.data.data) {
                  set({ permissions: response.data.data.permissions || [], isLoading: false });
               }
            } catch (error) {
               console.error('Failed to fetch permissions:', error);
               set({ permissions: [], isLoading: false });
            }
         },

         clearPermissions: () => {
            set({ permissions: [] });
         },
      }),
      {
         name: 'user-permission-store',
         partialize: (state) => ({ permissions: state.permissions }),
      }
   )
);

export default useUserPermissionStore;
