import type { CityData } from 'src/stores/city';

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

import useCityStore from 'src/stores/city';
import useProvinceStore from 'src/stores/province';

import { toast } from 'src/components/snackbar';
import { Form, Field } from 'src/components/hook-form';

// ----------------------------------------------------------------------

export type CityCUType = z.infer<typeof CityCUSchema>;
export const CityCUSchema = z.object({
   name: z.string().min(1, { message: 'Name is required!' }),
   province_id: z.string().min(1, { message: 'Province is required!' }),
});

// ----------------------------------------------------------------------

type Props = {
   open: boolean;
   onClose: () => void;
   onSuccess?: () => void;
   currentCity?: CityData;
};

export function CityCUForm({ currentCity, open, onClose, onSuccess }: Props) {
   const { update, add } = useCityStore();
   const { provinces, all: getProvinces } = useProvinceStore();

   const [provinceOptions, setProvinceOptions] = useState<any[]>([]);

   useEffect(() => {
      getProvinces({ limit: 100 });
   }, []);

   useEffect(() => {
      if (provinces && provinces.length > 0) {
         setProvinceOptions(provinces);
      }
   }, [provinces]);

   const defaultValues: CityCUType = {
      name: currentCity?.name || '',
      province_id: currentCity?.province_id || '',
   };

   const methods = useForm({
      mode: 'onSubmit',
      resolver: zodResolver(CityCUSchema),
      defaultValues,
   });

   const {
      reset,
      handleSubmit,
      formState: { isSubmitting },
   } = methods;

   useEffect(() => {
      if (open && currentCity) {
         reset({
            name: currentCity.name || '',
            province_id: currentCity.province_id || '',
         });
      } else if (open && !currentCity) {
         reset({
            name: '',
            province_id: '',
         });
      }
   }, [currentCity, open, reset]);

   const onSubmit = handleSubmit(async (data) => {
      try {
         let result;
         if (currentCity?.id) {
            result = await update({ id: currentCity.id, data });
         } else {
            result = await add(data);
         }

         if (result.success) {
            onSuccess?.();
            reset();
            toast.success(result.message || 'City saved successfully!');
         } else {
            toast.error(result.message || 'An error occurred');
         }
         onClose();
      } catch (error) {
         console.error(error);
         toast.error('An error occurred while saving the City');
      }
   });

   return (
      <Dialog
         fullWidth
         maxWidth={false}
         open={open}
         onClose={onClose}
         slotProps={{
            paper: {
               sx: { maxWidth: 520 },
            },
         }}
      >
         <DialogTitle>{currentCity ? 'Update' : 'Add New'} City</DialogTitle>

         <Form methods={methods} onSubmit={onSubmit}>
            <DialogContent sx={{ pt: 1 }}>
               <Box
                  sx={{
                     rowGap: 2,
                     columnGap: 2,
                     display: 'grid',
                  }}
               >
                  <Field.Text name="name" label="City Name" />
                  <Field.Autocomplete
                     name="province_id"
                     label="Select Province"
                     placeholder="Select Province"
                     options={provinceOptions}
                     onChange={(event, newValue) => {
                        // Extract the ID from the selected province object
                        const provinceId = newValue?.id || '';
                        methods.setValue('province_id', provinceId, { shouldValidate: true });
                     }}
                     getOptionLabel={(option) => {
                        if (typeof option === 'string') {
                           const found = provinceOptions.find((p) => p.id === option);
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
               </Box>
            </DialogContent>

            <DialogActions>
               <Button variant="outlined" onClick={onClose}>
                  Cancel
               </Button>
               <Button type="submit" variant="contained" loading={isSubmitting}>
                  {currentCity ? 'Update' : 'Add New'}
               </Button>
            </DialogActions>
         </Form>
      </Dialog>
   );
}
