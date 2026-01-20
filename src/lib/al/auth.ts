import { cache } from 'react';
import { jwtVerify } from 'jose';
// src/lib/al/auth.ts (versi diperbaiki)
import { cookies } from 'next/headers';

interface Session {
   userId: string;
   permissions: string[];
}

const JWT_SECRET = new TextEncoder().encode(process.env.JWT_SECRET!);

export const getServerSession = cache(async (): Promise<Session | null> => {
   const cookieStore = await cookies();
   const token = cookieStore.get('accessToken')?.value;

   if (!token) {
      return null; // biarkan AuthGuard handle redirect
   }

   try {
      const { payload } = await jwtVerify(token, JWT_SECRET);
      if (!payload.user_id) return null;
      const url = process.env.NEXT_PUBLIC_API_URL + '/auth/me/' + payload.user_id;
      const check = await fetch(url, {
         method: 'POST',
         headers: {
            'Content-Type': 'application/json',
         },
      });
      const res = await check.json();
      console.log('[DEBUG] payload in auth ts check user', res);
      if (!res.success) {
         return { userId: 'algans-cobalagi', permissions: [] };
      }

      // Fetch permissions separately from API
      const permUrl = process.env.NEXT_PUBLIC_API_URL + '/me/permissions';
      let permissions: string[] = [];
      try {
         const permCheck = await fetch(permUrl, {
            method: 'GET',
            headers: {
               'Content-Type': 'application/json',
               Cookie: `accessToken=${token}`,
            },
            credentials: 'include',
         });
         const permRes = await permCheck.json();
         permissions = permRes.success && permRes.data?.permissions ? permRes.data.permissions : [];
      } catch (error) {
         console.error('[DEBUG] Failed to fetch permissions:', error);
         // Continue without permissions rather than failing
      }

      return {
         userId: payload.user_id as string,
         permissions,
      };
   } catch (error) {
      // Token invalid/expired → biarkan AuthGuard redirect ke /api/auth/refresh
      return null;
   }
});
