import type { CrimeTypeData } from 'src/stores/crime-type';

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

import useCrimeTypeStore from 'src/stores/crime-type';

import { toast } from 'src/components/snackbar';
import { Form, Field } from 'src/components/hook-form';

// ----------------------------------------------------------------------

export type CrimeTypeCUType = z.infer<typeof CrimeTypeCUSchema>;
export const CrimeTypeCUSchema = z.object({
   name: z.string().min(1, { message: 'Name is required!' }),
});

// ----------------------------------------------------------------------

type Props = {
   open: boolean;
   onClose: () => void;
   onSuccess?: () => void;
   currentCrimeType?: CrimeTypeData;
};

export function CrimeTypeCUForm({ currentCrimeType, open, onClose, onSuccess }: Props) {
   const { update, add } = useCrimeTypeStore();

   const defaultValues: CrimeTypeCUType = {
      name: currentCrimeType?.name || '',
   };

   const methods = useForm({
      mode: 'onSubmit',
      resolver: zodResolver(CrimeTypeCUSchema),
      defaultValues,
   });

   const {
      reset,
      handleSubmit,
      formState: { isSubmitting },
   } = methods;

   useEffect(() => {
      if (open && currentCrimeType) {
         reset({
            name: currentCrimeType.name || '',
         });
      } else if (open && !currentCrimeType) {
         reset({
            name: '',
         });
      }
   }, [currentCrimeType, open, reset]);

   const onSubmit = handleSubmit(async (data) => {
      try {
         let result;
         if (currentCrimeType?.id) {
            result = await update({ id: currentCrimeType.id, data });
         } else {
            result = await add(data);
         }

         if (result.success) {
            onSuccess?.();
            reset();
            toast.success(result.message || 'Crime Type saved successfully!');
         } else {
            toast.error(result.message || 'An error occurred');
         }
         onClose();
      } catch (error) {
         console.error(error);
         toast.error('An error occurred while saving the Crime Type');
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
         <DialogTitle>{currentCrimeType ? 'Update' : 'Add New'} Crime Type</DialogTitle>

         <Form methods={methods} onSubmit={onSubmit}>
            <DialogContent sx={{ pt: 1 }}>
               <Box
                  sx={{
                     rowGap: 2,
                     columnGap: 2,
                     display: 'grid',
                  }}
               >
                  <Field.Text name="name" label="Crime Type Name" />
               </Box>
            </DialogContent>

            <DialogActions>
               <Button variant="outlined" onClick={onClose}>
                  Cancel
               </Button>
               <Button type="submit" variant="contained" loading={isSubmitting}>
                  {currentCrimeType ? 'Update' : 'Add New'}
               </Button>
            </DialogActions>
         </Form>
      </Dialog>
   );
}
