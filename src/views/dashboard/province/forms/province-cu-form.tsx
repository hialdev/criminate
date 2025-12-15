import type { ProvinceData } from 'src/stores/province';

import * as z from 'zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';

import useProvinceStore from 'src/stores/province';

import { toast } from 'src/components/snackbar';
import { Form, Field } from 'src/components/hook-form';

// ----------------------------------------------------------------------

export type ProvinceCUType = z.infer<typeof ProvinceCUSchema>;
export const ProvinceCUSchema = z.object({
   name: z.string().min(1, { message: 'Name is required!' }),
});

// ----------------------------------------------------------------------

type Props = {
   open: boolean;
   onClose: () => void;
   onSuccess?: () => void;
   currentProvince?: ProvinceData;
};

export function ProvinceCUForm({ currentProvince, open, onClose, onSuccess }: Props) {
   const { update, add } = useProvinceStore();

   const defaultValues: ProvinceCUType = {
      name: currentProvince?.name || '',
   };

   const methods = useForm({
      mode: 'onSubmit',
      resolver: zodResolver(ProvinceCUSchema),
      defaultValues,
   });

   const {
      reset,
      handleSubmit,
      formState: { isSubmitting },
   } = methods;

   useEffect(() => {
      if (open && currentProvince) {
         reset({
            name: currentProvince.name || '',
         });
      } else if (open && !currentProvince) {
         reset({
            name: '',
         });
      }
   }, [currentProvince, open, reset]);

   const onSubmit = handleSubmit(async (data) => {
      try {
         let result;
         if (currentProvince?.id) {
            result = await update({ id: currentProvince.id, data });
         } else {
            result = await add(data);
         }

         if (result.success) {
            onSuccess?.();
            reset();
            toast.success(result.message || 'Province saved successfully!');
         } else {
            toast.error(result.message || 'An error occurred');
         }
         onClose();
      } catch (error) {
         console.error(error);
         toast.error('An error occurred while saving the Province');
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
         <DialogTitle>{currentProvince ? 'Update' : 'Add New'} Province</DialogTitle>

         <Form methods={methods} onSubmit={onSubmit}>
            <DialogContent sx={{ pt: 1 }}>
               <Box
                  sx={{
                     rowGap: 2,
                     columnGap: 2,
                     display: 'grid',
                  }}
               >
                  <Field.Text name="name" label="Province Name" />
               </Box>
            </DialogContent>

            <DialogActions>
               <Button variant="outlined" onClick={onClose}>
                  Cancel
               </Button>
               <Button type="submit" variant="contained" loading={isSubmitting}>
                  {currentProvince ? 'Update' : 'Add New'}
               </Button>
            </DialogActions>
         </Form>
      </Dialog>
   );
}
