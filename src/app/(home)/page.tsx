import type { Metadata } from 'next';

import { redirect } from 'next/navigation';

import { paths } from 'src/routes/al/paths';


// ----------------------------------------------------------------------

export const metadata: Metadata = {
  title: 'Sistem Prediksi Kriminal Dashbaord',
  description:
    'This is an Admin Dashsboard for Sistem Prediksi Kriminal, manage all contents of official sites and web apps',
};

export default function Page() {
  return redirect(paths.dashboard.root);
}
    