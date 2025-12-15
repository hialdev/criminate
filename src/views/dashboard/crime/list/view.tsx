'use client';

import type { CrimeData } from 'src/stores/crime';

import { useState, useEffect, useCallback } from 'react';
import { useBoolean, useDebounce, useSetState } from 'minimal-shared/hooks';

import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Table from '@mui/material/Table';
import Button from '@mui/material/Button';
import Tooltip from '@mui/material/Tooltip';
import TableBody from '@mui/material/TableBody';
import IconButton from '@mui/material/IconButton';
import TableCell from '@mui/material/TableCell';
import TableRow from '@mui/material/TableRow';
import Checkbox from '@mui/material/Checkbox';
import Chip from '@mui/material/Chip';

import { paths } from 'src/routes/al/paths';

import useCrimeStore from 'src/stores/crime';
import useCrimeTypeStore from 'src/stores/crime-type';
import useCityStore from 'src/stores/city';
import useProvinceStore from 'src/stores/province';
import useInstansiStore from 'src/stores/instansi';
import { DashboardContent } from 'src/layouts/dashboard';

import { toast } from 'src/components/snackbar';
import { Iconify } from 'src/components/iconify';
import { Scrollbar } from 'src/components/scrollbar';
import { ConfirmDialog } from 'src/components/custom-dialog';
import { LoadingScreen } from 'src/components/loading-screen';
import { CustomBreadcrumbs } from 'src/components/custom-breadcrumbs';
import {
   useTable,
   emptyRows,
   rowInPage,
   TableNoData,
   getComparator,
   TableEmptyRows,
   TableHeadCustom,
   TableSelectedAction,
   TablePaginationCustom,
} from 'src/components/table';

import { CrimeCUForm } from '../forms/crime-cu-form';
import { fDate } from 'src/utils/format-time';
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';
import Select from '@mui/material/Select';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
   { id: 'instansi', label: 'Instansi' },
   { id: 'crime_type', label: 'Crime Type' },
   { id: 'count', label: 'Count' },
   { id: 'period', label: 'Period' },
   { id: '', width: 88 },
];

// ----------------------------------------------------------------------

export function CrimeListView() {
   const table = useTable();
   const confirmDialog = useBoolean();
   const addDialog = useBoolean();
   const editDialog = useBoolean();
   const { all, delete: destroy } = useCrimeStore();
   const { crimeTypes, all: getCrimeTypes } = useCrimeTypeStore();
   const { cities, all: getCities } = useCityStore();
   const { provinces, all: getProvinces } = useProvinceStore();
   const { instansis, all: getInstansis } = useInstansiStore();

   const [tableData, setTableData] = useState<CrimeData[]>([]);
   const [loading, setLoading] = useState<boolean>(true);
   const [currentCrime, setCurrentCrime] = useState<CrimeData | undefined>(undefined);
   const [crimeTypeOptions, setCrimeTypeOptions] = useState<any[]>([]);
   const [cityOptions, setCityOptions] = useState<any[]>([]);
   const [provinceOptions, setProvinceOptions] = useState<any[]>([]);
   const [instansiOptions, setInstansiOptions] = useState<any[]>([]);

   const [pagination, setPagination] = useState({
      page: 1,
      limit: 5,
      total: 0,
      totalPages: 1,
   });

   const filters = useSetState<{
      crime_type_ids: string[];
      min_count: number;
      max_count: number;
      city_id: string;
      province_id: string;
      instansi_id: string;
      month: number;
      year: number;
   }>({
      crime_type_ids: [],
      min_count: 0,
      max_count: 0,
      city_id: '',
      province_id: '',
      instansi_id: '',
      month: 0,
      year: 0,
   });
   const { state: currentFilters, setState: updateFilters } = filters;

   useEffect(() => {
      getCrimeTypes({ limit: 100 });
      getCities({ limit: 1000 });
      getProvinces({ limit: 100 });
      getInstansis({ limit: 1000 });
   }, []);

   useEffect(() => {
      if (crimeTypes && crimeTypes.length > 0) {
         setCrimeTypeOptions(crimeTypes);
      }
   }, [crimeTypes]);

   useEffect(() => {
      if (cities && cities.length > 0) {
         setCityOptions(cities);
      }
   }, [cities]);

   useEffect(() => {
      if (provinces && provinces.length > 0) {
         setProvinceOptions(provinces);
      }
   }, [provinces]);

   useEffect(() => {
      if (instansis && instansis.length > 0) {
         setInstansiOptions(instansis);
      }
   }, [instansis]);

   const fetchData = async () => {
      setLoading(true);

      const params = {
         page: table.page + 1,
         limit: table.rowsPerPage,
         sort: table.orderBy,
         order: table.order,
         crime_type_ids: currentFilters.crime_type_ids.join(','),
         min_count: currentFilters.min_count || undefined,
         max_count: currentFilters.max_count || undefined,
         city_id: currentFilters.city_id || '',
         province_id: currentFilters.province_id || '',
         instansi_id: currentFilters.instansi_id || '',
         month: currentFilters.month || undefined,
         year: currentFilters.year || undefined,
      };

      const res = await all(params);

      if (res.success) {
         const { pagination: pgnt, crimes } = res.data;
         setTableData(crimes || []);
         setPagination({
            page: pgnt.page,
            limit: pgnt.limit,
            total: pgnt.total,
            totalPages: pgnt.totalPages,
         });
      } else {
         toast.error('Gagal memuat data crime');
      }

      setLoading(false);
   };

   useEffect(() => {
      fetchData();
   }, [
      table.page,
      table.rowsPerPage,
      table.order,
      table.orderBy,
      currentFilters.crime_type_ids,
      currentFilters.min_count,
      currentFilters.max_count,
      currentFilters.city_id,
      currentFilters.province_id,
      currentFilters.instansi_id,
      currentFilters.month,
      currentFilters.year,
   ]);

   const dataFiltered = tableData;
   const dataInPage = rowInPage(dataFiltered, table.page, table.rowsPerPage);

   const canReset =
      currentFilters.crime_type_ids.length > 0 ||
      currentFilters.min_count > 0 ||
      currentFilters.max_count > 0 ||
      !!currentFilters.city_id ||
      !!currentFilters.province_id ||
      !!currentFilters.instansi_id ||
      currentFilters.month > 0 ||
      currentFilters.year > 0;
   const notFound = (!dataFiltered.length && canReset) || !dataFiltered.length;

   const handleDeleteRow = useCallback(
      async (id: string) => {
         try {
            const reqdel = await destroy({ id });
            if (reqdel.success) {
               toast.success(reqdel.message);
            }
         } catch (error: any) {
            toast.error('Gagal menghapus data');
         }
         fetchData();
         table.onUpdatePageDeleteRow(dataInPage.length);
      },
      [dataInPage.length, table]
   );

   const handleDeleteRows = useCallback(async () => {
      if (table.selected.length === 0) {
         toast.info('Tidak ada data yang dipilih!');
         return;
      }

      try {
         for (const id of table.selected) {
            try {
               const reqdel = await destroy({ id });
               if (reqdel.success) {
                  toast.success(reqdel.message || `Berhasil hapus crime dengan ID: ${id}`);
               } else {
                  toast.error(reqdel.message || `Gagal hapus crime dengan ID: ${id}`);
               }
            } catch (error) {
               toast.error(`Gagal hapus crime dengan ID: ${id}`);
            }
         }

         fetchData();
         table.onUpdatePageDeleteRows(dataInPage.length, dataFiltered.length);
      } catch (error) {
         toast.error('Terjadi kesalahan saat menghapus data!');
      }
   }, [table, dataInPage.length, dataFiltered.length]);

   const handleEditRow = (crime: CrimeData) => {
      setCurrentCrime(crime);
      editDialog.onTrue();
   };

   const renderFormAdd = () => (
      <CrimeCUForm
         open={addDialog.value}
         onSuccess={() => fetchData()}
         onClose={addDialog.onFalse}
      />
   );

   const renderFormEdit = () => (
      <CrimeCUForm
         open={editDialog.value}
         currentCrime={currentCrime}
         onSuccess={() => fetchData()}
         onClose={editDialog.onFalse}
      />
   );

   const renderConfirmDialog = () => (
      <ConfirmDialog
         open={confirmDialog.value}
         onClose={confirmDialog.onFalse}
         title="Delete"
         content={
            <>
               Are you sure want to delete <strong> {table.selected.length} </strong> items?
            </>
         }
         action={
            <Button
               variant="contained"
               color="error"
               onClick={() => {
                  handleDeleteRows();
                  confirmDialog.onFalse();
               }}
            >
               Delete
            </Button>
         }
      />
   );

   const monthOptions = [
      { value: 0, label: 'All Months' },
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
      <>
         <DashboardContent>
            <CustomBreadcrumbs
               heading="Crime Data"
               links={[
                  { name: 'Dashboard', href: paths.dashboard.root },
                  { name: 'Crime', href: paths.dashboard.crimes.root },
                  { name: 'List' },
               ]}
               action={
                  <Button
                     onClick={addDialog.onTrue}
                     variant="contained"
                     startIcon={<Iconify icon="mingcute:add-line" />}
                  >
                     Add Crime Data
                  </Button>
               }
               sx={{ mb: { xs: 3, md: 5 } }}
            />

            <Card>
               <Box sx={{ p: 2.5 }}>
                  <Box
                     sx={{
                        display: 'grid',
                        gap: 2,
                        gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                        mb: 2,
                     }}
                  >
                     <Autocomplete
                        multiple
                        options={crimeTypeOptions}
                        value={crimeTypeOptions.filter((ct) =>
                           currentFilters.crime_type_ids.includes(ct.id)
                        )}
                        onChange={(event, newValue) => {
                           updateFilters({ crime_type_ids: newValue.map((v: any) => v.id) });
                           table.onResetPage();
                        }}
                        getOptionLabel={(option) => option.name || ''}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        renderInput={(params) => (
                           <TextField
                              {...params}
                              label="Filter by Crime Type"
                              placeholder="Select crime types"
                           />
                        )}
                        renderTags={(selected, getTagProps) =>
                           selected.map((option, index) => (
                              <Chip
                                 {...getTagProps({ index })}
                                 key={option.id}
                                 label={option.name}
                                 size="small"
                                 color="error"
                                 variant="soft"
                              />
                           ))
                        }
                     />
                     <Autocomplete
                        options={instansiOptions}
                        value={
                           instansiOptions.find((i) => i.id === currentFilters.instansi_id) || null
                        }
                        onChange={(event, newValue) => {
                           updateFilters({ instansi_id: newValue?.id || '' });
                           table.onResetPage();
                        }}
                        getOptionLabel={(option) => option.title || ''}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        renderInput={(params) => (
                           <TextField
                              {...params}
                              label="Filter by Instansi"
                              placeholder="Select instansi"
                           />
                        )}
                     />
                     <Autocomplete
                        options={cityOptions}
                        value={cityOptions.find((c) => c.id === currentFilters.city_id) || null}
                        onChange={(event, newValue) => {
                           updateFilters({ city_id: newValue?.id || '' });
                           table.onResetPage();
                        }}
                        getOptionLabel={(option) => option.name || ''}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        renderInput={(params) => (
                           <TextField
                              {...params}
                              label="Filter by City"
                              placeholder="Select city"
                           />
                        )}
                     />
                  </Box>
                  <Box
                     sx={{
                        display: 'grid',
                        gap: 2,
                        gridTemplateColumns: { xs: '1fr', md: 'repeat(5, 1fr)' },
                     }}
                  >
                     <Autocomplete
                        options={provinceOptions}
                        value={
                           provinceOptions.find((p) => p.id === currentFilters.province_id) || null
                        }
                        onChange={(event, newValue) => {
                           updateFilters({ province_id: newValue?.id || '' });
                           table.onResetPage();
                        }}
                        getOptionLabel={(option) => option.name || ''}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        renderInput={(params) => (
                           <TextField
                              {...params}
                              label="Filter by Province"
                              placeholder="Select province"
                           />
                        )}
                     />
                     <TextField
                        label="Min Count"
                        type="number"
                        value={currentFilters.min_count || ''}
                        onChange={(e) => {
                           updateFilters({ min_count: parseInt(e.target.value) || 0 });
                           table.onResetPage();
                        }}
                     />
                     <TextField
                        label="Max Count"
                        type="number"
                        value={currentFilters.max_count || ''}
                        onChange={(e) => {
                           updateFilters({ max_count: parseInt(e.target.value) || 0 });
                           table.onResetPage();
                        }}
                     />
                     <Select
                        label="Month"
                        value={currentFilters.month}
                        onChange={(e) => {
                           updateFilters({ month: Number(e.target.value) || 0 });
                           table.onResetPage();
                        }}
                        displayEmpty
                     >
                        {monthOptions.map((month) => (
                           <option key={month.value} value={month.value}>
                              {month.label}
                           </option>
                        ))}
                     </Select>
                     <TextField
                        label="Year"
                        type="number"
                        placeholder="e.g. 2024"
                        value={currentFilters.year || ''}
                        onChange={(e) => {
                           updateFilters({ year: parseInt(e.target.value) || 0 });
                           table.onResetPage();
                        }}
                     />
                  </Box>
               </Box>

               {loading ? (
                  <LoadingScreen />
               ) : (
                  <Box sx={{ position: 'relative' }}>
                     <TableSelectedAction
                        dense={table.dense}
                        numSelected={table.selected.length}
                        rowCount={dataFiltered.length}
                        onSelectAllRows={(checked) =>
                           table.onSelectAllRows(
                              checked,
                              dataFiltered
                                 .map((row) => row.id)
                                 .filter((id): id is string => id !== undefined)
                           )
                        }
                        action={
                           <Tooltip title="Delete">
                              <IconButton color="primary" onClick={confirmDialog.onTrue}>
                                 <Iconify icon="solar:trash-bin-trash-bold" />
                              </IconButton>
                           </Tooltip>
                        }
                     />

                     <Scrollbar>
                        <Table size={table.dense ? 'small' : 'medium'} sx={{ minWidth: 960 }}>
                           <TableHeadCustom
                              order={table.order}
                              orderBy={table.orderBy}
                              headCells={TABLE_HEAD}
                              rowCount={dataFiltered.length}
                              numSelected={table.selected.length}
                              onSort={table.onSort}
                              onSelectAllRows={(checked) =>
                                 table.onSelectAllRows(
                                    checked,
                                    dataFiltered
                                       .map((row) => row.id)
                                       .filter((id): id is string => id !== undefined)
                                 )
                              }
                           />

                           <TableBody>
                              {dataFiltered.map((row) => (
                                 <TableRow
                                    hover
                                    key={row.id}
                                    selected={table.selected.includes(row.id || '')}
                                 >
                                    <TableCell padding="checkbox">
                                       <Checkbox
                                          checked={table.selected.includes(row.id || '')}
                                          onClick={() => table.onSelectRow(row.id || '')}
                                       />
                                    </TableCell>
                                    <TableCell>{row.instansi?.title || '-'}</TableCell>
                                    <TableCell>{row.crime_type?.name || '-'}</TableCell>
                                    <TableCell>{row.count}</TableCell>
                                    <TableCell>
                                       {monthOptions.find((m) => m.value === row.month)?.label ||
                                          row.month}{' '}
                                       {row.year}
                                    </TableCell>
                                    <TableCell align="right">
                                       <IconButton onClick={() => handleEditRow(row)}>
                                          <Iconify icon="solar:pen-bold" />
                                       </IconButton>
                                       <IconButton
                                          onClick={() => handleDeleteRow(row.id || '')}
                                          sx={{ color: 'error.main' }}
                                       >
                                          <Iconify icon="solar:trash-bin-trash-bold" />
                                       </IconButton>
                                    </TableCell>
                                 </TableRow>
                              ))}

                              {!loading && dataFiltered.length < 0 && (
                                 <TableEmptyRows
                                    height={table.dense ? 56 : 76}
                                    emptyRows={emptyRows(
                                       table.page,
                                       table.rowsPerPage,
                                       dataFiltered.length
                                    )}
                                 />
                              )}

                              {pagination.totalPages === 0 && <TableNoData notFound={notFound} />}
                           </TableBody>
                        </Table>
                     </Scrollbar>
                  </Box>
               )}

               <TablePaginationCustom
                  page={pagination.page - 1}
                  dense={table.dense}
                  count={pagination.total}
                  rowsPerPage={pagination.limit}
                  onPageChange={(e, newPage) => {
                     table.onChangePage(e, newPage);
                     fetchData();
                  }}
                  onRowsPerPageChange={(e) => {
                     const newLimit = parseInt(e.target.value, 10);
                     table.onChangeRowsPerPage(e as any);
                     setPagination((prev) => ({ ...prev, limit: newLimit, page: 1 }));
                     table.onResetPage();
                     fetchData();
                  }}
                  onChangeDense={table.onChangeDense}
                  labelDisplayedRows={({ from, to }) =>
                     `${pagination.page} of ${pagination.totalPages} (${from}-${to} of ${pagination.total})`
                  }
               />
            </Card>
         </DashboardContent>

         {renderConfirmDialog()}
         {renderFormAdd()}
         {renderFormEdit()}
      </>
   );
}
