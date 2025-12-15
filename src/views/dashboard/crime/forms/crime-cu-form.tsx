import type { CrimeData } from 'src/stores/crime';

import * as z from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import MenuItem from '@mui/material/MenuItem';

import useCrimeStore from 'src/stores/crime';
import useInstansiStore from 'src/stores/instansi';
import useCrimeTypeStore from 'src/stores/crime-type';

import { toast } from 'src/components/snackbar';
import { Form, Field } from 'src/components/hook-form';

// ----------------------------------------------------------------------

export type CrimeCUType = z.infer<typeof CrimeCUSchema>;
export const CrimeCUSchema = z.object({
   instansi_id: z.string().min(1, { message: 'Instansi is required!' }),
   crime_type_id: z.string().min(1, { message: 'Crime Type is required!' }),
   count: z.number().min(0, { message: 'Count must be at least 0!' }),
   month: z
      .number()
      .min(1, { message: 'Month must be between 1-12!' })
      .max(12, { message: 'Month must be between 1-12!' }),
   year: z
      .number()
      .min(1900, { message: 'Year must be valid!' })
      .max(2100, { message: 'Year must be valid!' }),
});

// ----------------------------------------------------------------------

type Props = {
   open: boolean;
   onClose: () => void;
   onSuccess?: () => void;
   currentCrime?: CrimeData;
};

export function CrimeCUForm({ currentCrime, open, onClose, onSuccess }: Props) {
   const { update, add } = useCrimeStore();
   const { instansis, all: getInstansis } = useInstansiStore();
   const { crimeTypes, all: getCrimeTypes } = useCrimeTypeStore();

   const [instansiOptions, setInstansiOptions] = useState<any[]>([]);
   const [crimeTypeOptions, setCrimeTypeOptions] = useState<any[]>([]);

   useEffect(() => {
      getInstansis({ limit: 1000 });
      getCrimeTypes({ limit: 100 });
   }, []);

   useEffect(() => {
      if (instansis && instansis.length > 0) {
         setInstansiOptions(instansis);
      }
   }, [instansis]);

   useEffect(() => {
      if (crimeTypes && crimeTypes.length > 0) {
         setCrimeTypeOptions(crimeTypes);
      }
   }, [crimeTypes]);

   const defaultValues: CrimeCUType = {
      instansi_id: currentCrime?.instansi_id || '',
      crime_type_id: currentCrime?.crime_type_id || '',
      count: currentCrime?.count || 0,
      month: currentCrime?.month || new Date().getMonth() + 1,
      year: currentCrime?.year || new Date().getFullYear(),
   };

   const methods = useForm({
      mode: 'onSubmit',
      resolver: zodResolver(CrimeCUSchema),
      defaultValues,
   });

   const {
      reset,
      handleSubmit,
      formState: { isSubmitting },
   } = methods;

   useEffect(() => {
      if (open && currentCrime) {
         reset({
            instansi_id: currentCrime.instansi_id || '',
            crime_type_id: currentCrime.crime_type_id || '',
            count: currentCrime.count || 0,
            month: currentCrime.month || new Date().getMonth() + 1,
            year: currentCrime.year || new Date().getFullYear(),
         });
      } else if (open && !currentCrime) {
         reset({
            instansi_id: '',
            crime_type_id: '',
            count: 0,
            month: new Date().getMonth() + 1,
            year: new Date().getFullYear(),
         });
      }
   }, [currentCrime, open, reset]);

   const onSubmit = handleSubmit(async (data) => {
      try {
         let result;
         if (currentCrime?.id) {
            result = await update({ id: currentCrime.id, data });
         } else {
            result = await add(data);
         }

         if (result.success) {
            onSuccess?.();
            reset();
            toast.success(result.message || 'Crime data saved successfully!');
         } else {
            toast.error(result.message || 'An error occurred');
         }
         onClose();
      } catch (error) {
         console.error(error);
         toast.error('An error occurred while saving the Crime data');
      }
   });

   const monthOptions = [
      { value: 1, label: 'January' },
      { value: 2, label: 'February' },
      { value: 3, label: 'March' },
      { value: 4, label: 'April' },
      { value: 5, label: 'May' },
      { value: 6, label: 'June' },
      { value: 7, label: 'July' },
      { value: 8, label: 'August' },
      { value: 9, label: 'September' },
      { value: 10, label: 'October' },
      { value: 11, label: 'November' },
      { value: 12, label: 'December' },
   ];

   return (
      <Dialog
         fullWidth
         maxWidth={false}
         open={open}
         onClose={onClose}
         slotProps={{
            paper: {
               sx: { maxWidth: 620 },
            },
         }}
      >
         <DialogTitle>{currentCrime ? 'Update' : 'Add New'} Crime Data</DialogTitle>

         <Form methods={methods} onSubmit={onSubmit}>
            <DialogContent sx={{ pt: 1 }}>
               <Box
                  sx={{
                     rowGap: 2,
                     columnGap: 2,
                     display: 'grid',
                  }}
               >
                  <Field.Autocomplete
                     name="instansi_id"
                     label="Select Instansi"
                     placeholder="Select Instansi"
                     options={instansiOptions}
                     onChange={(event, newValue) => {
                        const instansiId = newValue?.id || '';
                        methods.setValue('instansi_id', instansiId, { shouldValidate: true });
                     }}
                     getOptionLabel={(option) => {
                        if (typeof option === 'string') {
                           const found = instansiOptions.find((i) => i.id === option);
                           return found?.title || option;
                        }
                        return option.title || '';
                     }}
                     getOptionKey={(option) => (typeof option === 'string' ? option : option.id)}
                     isOptionEqualToValue={(option, value) => {
                        if (typeof value === 'string') {
                           return (typeof option === 'string' ? option : option.id) === value;
                        }
                        return option.id === value.id;
                     }}
                  />
                  <Field.Autocomplete
                     name="crime_type_id"
                     label="Select Crime Type"
                     placeholder="Select Crime Type"
                     options={crimeTypeOptions}
                     onChange={(event, newValue) => {
                        const crimeTypeId = newValue?.id || '';
                        methods.setValue('crime_type_id', crimeTypeId, { shouldValidate: true });
                     }}
                     getOptionLabel={(option) => {
                        if (typeof option === 'string') {
                           const found = crimeTypeOptions.find((c) => c.id === option);
                           return found?.name || option;
                        }
                        return option.name || '';
                     }}
                     getOptionKey={(option) => (typeof option === 'string' ? option : option.id)}
                     isOptionEqualToValue={(option, value) => {
                        if (typeof value === 'string') {
                           return (typeof option === 'string' ? option : option.id) === value;
                        }
                        return option.id === value.id;
                     }}
                  />
                  <Field.Text name="count" label="Crime Count" type="number" />
                  <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 2 }}>
                     <Field.Select name="month" label="Month">
                        {monthOptions.map((month) => (
                           <MenuItem key={month.value} value={month.value}>
                              {month.label}
                           </MenuItem>
                        ))}
                     </Field.Select>
                     <Field.Text name="year" label="Year" type="number" />
                  </Box>
               </Box>
            </DialogContent>

            <DialogActions>
               <Button variant="outlined" onClick={onClose}>
                  Cancel
               </Button>
               <Button type="submit" variant="contained" loading={isSubmitting}>
                  {currentCrime ? 'Update' : 'Add New'}
               </Button>
            </DialogActions>
         </Form>
      </Dialog>
   );
}
