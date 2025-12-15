import type { InstansiData } from 'src/stores/instansi';

import * as z from 'zod';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useState } from 'react';

import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import Typography from '@mui/material/Typography';
import DialogTitle from '@mui/material/DialogTitle';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';

import useInstansiStore from 'src/stores/instansi';
import useCityStore from 'src/stores/city';
import { CONFIG } from 'src/global-config';

import { toast } from 'src/components/snackbar';
import { Form, Field, schemaUtils } from 'src/components/hook-form';

function slugify(text: string): string {
   return text
      .toString()
      .toLowerCase()
      .trim()
      .replace(/\s+/g, '-')
      .replace(/[^\w\-]+/g, '')
      .replace(/\-\-+/g, '-');
}

// ----------------------------------------------------------------------

export type InstansiCUType = z.infer<typeof InstansiCUSchema>;
export const InstansiCUSchema = z.object({
   title: z.string().min(1, { message: 'Title is required!' }),
   slug: z.string().min(1, { message: 'Slug is required!' }),
   city_id: z.string().min(1, { message: 'City is required!' }),
   parent_instansi_id: z.string().optional(),
   image: schemaUtils.file({ error: 'Image is required!' }).optional(),
});

// ----------------------------------------------------------------------

type Props = {
   open: boolean;
   onClose: () => void;
   onSuccess?: () => void;
   currentInstansi?: InstansiData;
};

export function InstansiCUForm({ currentInstansi, open, onClose, onSuccess }: Props) {
   const { update, add, all: getAllInstansi } = useInstansiStore();
   const { cities, all: getCities } = useCityStore();

   const [cityOptions, setCityOptions] = useState<any[]>([]);
   const [instansiOptions, setInstansiOptions] = useState<any[]>([]);
   const [slug, setSlug] = useState<string>(currentInstansi?.slug || '');

   useEffect(() => {
      getCities({ limit: 1000 });
      getAllInstansi({ limit: 1000 });
   }, []);

   useEffect(() => {
      if (cities && cities.length > 0) {
         setCityOptions(cities);
      }
   }, [cities]);

   useEffect(() => {
      getAllInstansi({ limit: 1000 }).then((res) => {
         if (res.success && res.data.instansis) {
            // Filter out current instansi to prevent self-reference
            const filtered = res.data.instansis.filter(
               (inst: any) => inst.id !== currentInstansi?.id
            );
            setInstansiOptions(filtered);
         }
      });
   }, [currentInstansi]);

   const defaultValues: InstansiCUType = {
      title: currentInstansi?.title || '',
      slug: currentInstansi?.slug || '',
      city_id: currentInstansi?.city_id || '',
      parent_instansi_id: currentInstansi?.parent_instansi_id || undefined,
      image:
         typeof currentInstansi?.image === 'string' && currentInstansi?.image
            ? `${CONFIG.apiHostUrl}/${currentInstansi.image}`
            : currentInstansi?.image,
   };

   const methods = useForm({
      mode: 'onSubmit',
      resolver: zodResolver(InstansiCUSchema),
      defaultValues,
   });

   const {
      reset,
      handleSubmit,
      setValue,
      formState: { isSubmitting },
   } = methods;

   useEffect(() => {
      if (open && currentInstansi) {
         const newSlug = currentInstansi.slug || '';
         setSlug(newSlug);
         reset({
            title: currentInstansi.title || '',
            slug: newSlug,
            city_id: currentInstansi.city_id || '',
            parent_instansi_id: currentInstansi.parent_instansi_id || undefined,
            image:
               typeof currentInstansi.image === 'string' && currentInstansi.image
                  ? `${CONFIG.apiHostUrl}/${currentInstansi.image}`
                  : currentInstansi.image,
         });
      } else if (open && !currentInstansi) {
         setSlug('');
         reset({
            title: '',
            slug: '',
            city_id: '',
            parent_instansi_id: undefined,
            image: undefined,
         });
      }
   }, [currentInstansi, open, reset]);

   const onSubmit = handleSubmit(async (data) => {
      try {
         const formData = {
            ...data,
         };

         let result;
         if (currentInstansi?.id) {
            result = await update({ id: currentInstansi.id, data: formData });
         } else {
            result = await add({ data: formData });
         }

         if (result.success) {
            onSuccess?.();
            reset();
            toast.success(result.message || 'Instansi saved successfully!');
         } else {
            toast.error(result.message || 'An error occurred');
         }
         onClose();
      } catch (error) {
         console.error(error);
         toast.error('An error occurred while saving the Instansi');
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
               sx: { maxWidth: 720 },
            },
         }}
      >
         <DialogTitle>{currentInstansi ? 'Update' : 'Add New'} Instansi</DialogTitle>

         <Form methods={methods} onSubmit={onSubmit}>
            <DialogContent sx={{ pt: 1 }}>
               <Box sx={{ mb: 3 }}>
                  <Field.Upload
                     name="image"
                     maxSize={5242880}
                     helperText={
                        <Typography
                           variant="caption"
                           sx={{
                              mt: 1,
                              display: 'block',
                              textAlign: 'center',
                              color: 'text.disabled',
                           }}
                        >
                           Allowed *.jpeg, *.jpg, *.png, max size of 5MB
                        </Typography>
                     }
                  />
               </Box>

               <Box
                  sx={{
                     rowGap: 2,
                     columnGap: 2,
                     display: 'grid',
                  }}
               >
                  <Field.Text
                     name="title"
                     label="Instansi Title"
                     onBlur={(e) => {
                        const newSlug = slugify(e.target.value);
                        setSlug(newSlug);
                        methods.setValue('slug', newSlug, { shouldValidate: true });
                     }}
                  />
                  <Field.Text
                     name="slug"
                     label="Slug"
                     slotProps={{
                        input: {
                           readOnly: true,
                        },
                     }}
                     helperText="URL-friendly version of the title"
                  />
                  <Field.Autocomplete
                     name="city_id"
                     label="Select City"
                     placeholder="Select City"
                     options={cityOptions}
                     onChange={(event, newValue) => {
                        const cityId = newValue?.id || '';
                        methods.setValue('city_id', cityId, { shouldValidate: true });
                     }}
                     getOptionLabel={(option) => {
                        if (typeof option === 'string') {
                           const found = cityOptions.find((c) => c.id === option);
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
                  <Field.Autocomplete
                     name="parent_instansi_id"
                     label="Parent Instansi (Optional)"
                     placeholder="Select Parent Instansi"
                     options={instansiOptions}
                     onChange={(event, newValue) => {
                        const parentId = newValue?.id || '';
                        methods.setValue('parent_instansi_id', parentId, { shouldValidate: true });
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
               </Box>
            </DialogContent>

            <DialogActions>
               <Button variant="outlined" onClick={onClose}>
                  Cancel
               </Button>
               <Button type="submit" variant="contained" loading={isSubmitting}>
                  {currentInstansi ? 'Update' : 'Add New'}
               </Button>
            </DialogActions>
         </Form>
      </Dialog>
   );
}
