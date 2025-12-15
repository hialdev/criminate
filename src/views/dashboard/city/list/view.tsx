'use client';

import type { CityData } from 'src/stores/city';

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
import TextField from '@mui/material/TextField';
import Autocomplete from '@mui/material/Autocomplete';

import { paths } from 'src/routes/al/paths';

import useCityStore from 'src/stores/city';
import useProvinceStore from 'src/stores/province';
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

import { CityCUForm } from '../forms/city-cu-form';
import { fDate } from 'src/utils/format-time';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
   { id: 'name', label: 'City Name' },
   { id: 'province', label: 'Province' },
   { id: 'created_at', label: 'Created At' },
   { id: '', width: 88 },
];

// ----------------------------------------------------------------------

export function CityListView() {
   const table = useTable();
   const confirmDialog = useBoolean();
   const addDialog = useBoolean();
   const editDialog = useBoolean();
   const { all, delete: destroy } = useCityStore();
   const { provinces, all: getProvinces } = useProvinceStore();

   const [tableData, setTableData] = useState<CityData[]>([]);
   const [loading, setLoading] = useState<boolean>(true);
   const [currentCity, setCurrentCity] = useState<CityData | undefined>(undefined);
   const [provinceOptions, setProvinceOptions] = useState<any[]>([]);

   const [pagination, setPagination] = useState({
      page: 1,
      limit: 5,
      total: 0,
      totalPages: 1,
   });

   const filters = useSetState<{ name: string; province_ids: string[] }>({
      name: '',
      province_ids: [],
   });
   const { state: currentFilters, setState: updateFilters } = filters;

   useEffect(() => {
      getProvinces({ limit: 100 });
   }, []);

   useEffect(() => {
      if (provinces && provinces.length > 0) {
         setProvinceOptions(provinces);
      }
   }, [provinces]);

   const fetchData = async () => {
      setLoading(true);

      const params = {
         page: table.page + 1,
         limit: table.rowsPerPage,
         sort: table.orderBy,
         order: table.order,
         search: currentFilters.name || '',
         province_ids: currentFilters.province_ids.join(','),
      };

      const res = await all(params);

      if (res.success) {
         const { pagination: pgnt, cities } = res.data;
         setTableData(cities || []);
         setPagination({
            page: pgnt.page,
            limit: pgnt.limit,
            total: pgnt.total,
            totalPages: pgnt.totalPages,
         });
      } else {
         toast.error('Gagal memuat data city');
      }

      setLoading(false);
   };

   const [debouncedSearch] = useDebounce(currentFilters.name, 500);

   useEffect(() => {
      fetchData();
   }, [
      table.page,
      table.rowsPerPage,
      table.order,
      table.orderBy,
      debouncedSearch,
      currentFilters.province_ids,
   ]);

   const dataFiltered = tableData;
   const dataInPage = rowInPage(dataFiltered, table.page, table.rowsPerPage);

   const canReset = !!currentFilters.name || currentFilters.province_ids.length > 0;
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
                  toast.success(reqdel.message || `Berhasil hapus city dengan ID: ${id}`);
               } else {
                  toast.error(reqdel.message || `Gagal hapus city dengan ID: ${id}`);
               }
            } catch (error) {
               toast.error(`Gagal hapus city dengan ID: ${id}`);
            }
         }

         fetchData();
         table.onUpdatePageDeleteRows(dataInPage.length, dataFiltered.length);
      } catch (error) {
         toast.error('Terjadi kesalahan saat menghapus data!');
      }
   }, [table, dataInPage.length, dataFiltered.length]);

   const handleEditRow = (city: CityData) => {
      setCurrentCity(city);
      editDialog.onTrue();
   };

   const handleFilterByProvince = (provinceIds: string[]) => {
      updateFilters({ province_ids: provinceIds });
      table.onResetPage();
   };

   const renderFormAdd = () => (
      <CityCUForm
         open={addDialog.value}
         onSuccess={() => fetchData()}
         onClose={addDialog.onFalse}
      />
   );

   const renderFormEdit = () => (
      <CityCUForm
         open={editDialog.value}
         currentCity={currentCity}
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

   return (
      <>
         <DashboardContent>
            <CustomBreadcrumbs
               heading="Cities"
               links={[
                  { name: 'Dashboard', href: paths.dashboard.root },
                  { name: 'City', href: paths.dashboard.cities.root },
                  { name: 'List' },
               ]}
               action={
                  <Button
                     onClick={addDialog.onTrue}
                     variant="contained"
                     startIcon={<Iconify icon="mingcute:add-line" />}
                  >
                     Add City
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
                        gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
                     }}
                  >
                     <TextField
                        placeholder="Search by name..."
                        value={currentFilters.name}
                        onChange={(e) => {
                           updateFilters({ name: e.target.value });
                           table.onResetPage();
                        }}
                        InputProps={{
                           startAdornment: (
                              <Iconify
                                 icon="eva:search-fill"
                                 sx={{ color: 'text.disabled', mr: 1 }}
                              />
                           ),
                        }}
                     />
                     <Autocomplete
                        multiple
                        options={provinceOptions}
                        value={provinceOptions.filter((p) =>
                           currentFilters.province_ids.includes(p.id)
                        )}
                        onChange={(event, newValue) => {
                           handleFilterByProvince(newValue.map((v: any) => v.id));
                        }}
                        getOptionLabel={(option) => option.name || ''}
                        isOptionEqualToValue={(option, value) => option.id === value.id}
                        renderInput={(params) => (
                           <TextField
                              {...params}
                              label="Filter by Province"
                              placeholder="Select provinces"
                           />
                        )}
                        renderTags={(selected, getTagProps) =>
                           selected.map((option, index) => (
                              <Chip
                                 {...getTagProps({ index })}
                                 key={option.id}
                                 label={option.name}
                                 size="small"
                                 color="info"
                                 variant="soft"
                              />
                           ))
                        }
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
                                    <TableCell>{row.name}</TableCell>
                                    <TableCell>{row.province?.name || '-'}</TableCell>
                                    <TableCell>
                                       {row.created_at ? fDate(row.created_at) : '-'}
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
