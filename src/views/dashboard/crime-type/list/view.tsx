'use client';

import type { CrimeTypeData } from 'src/stores/crime-type';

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

import { paths } from 'src/routes/al/paths';

import useCrimeTypeStore from 'src/stores/crime-type';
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

import { CrimeTypeCUForm } from '../forms/crime-type-cu-form';
import { fDate } from 'src/utils/format-time';
import TextField from '@mui/material/TextField';

// ----------------------------------------------------------------------

const TABLE_HEAD = [
   { id: 'name', label: 'Name' },
   { id: 'created_at', label: 'Created At' },
   { id: '', width: 88 },
];

// ----------------------------------------------------------------------

export function CrimeTypeListView() {
   const table = useTable();
   const confirmDialog = useBoolean();
   const addDialog = useBoolean();
   const editDialog = useBoolean();
   const { all, delete: destroy } = useCrimeTypeStore();

   const [tableData, setTableData] = useState<CrimeTypeData[]>([]);
   const [loading, setLoading] = useState<boolean>(true);
   const [currentCrimeType, setCurrentCrimeType] = useState<CrimeTypeData | undefined>(undefined);

   const [pagination, setPagination] = useState({
      page: 1,
      limit: 5,
      total: 0,
      totalPages: 1,
   });

   const filters = useSetState<{ name: string }>({ name: '' });
   const { state: currentFilters, setState: updateFilters } = filters;

   const fetchData = async () => {
      setLoading(true);

      const params = {
         page: table.page + 1,
         limit: table.rowsPerPage,
         sort: table.orderBy,
         order: table.order,
         search: currentFilters.name || '',
      };

      const res = await all(params);

      if (res.success) {
         const { pagination: pgnt, crime_types } = res.data;
         setTableData(crime_types || []);
         setPagination({
            page: pgnt.page,
            limit: pgnt.limit,
            total: pgnt.total,
            totalPages: pgnt.totalPages,
         });
      } else {
         toast.error('Gagal memuat data crime type');
      }

      setLoading(false);
   };

   const [debouncedSearch] = useDebounce(currentFilters.name, 500);

   useEffect(() => {
      fetchData();
   }, [table.page, table.rowsPerPage, table.order, table.orderBy, debouncedSearch]);

   const dataFiltered = tableData;
   const dataInPage = rowInPage(dataFiltered, table.page, table.rowsPerPage);

   const canReset = !!currentFilters.name;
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
                  toast.success(reqdel.message || `Berhasil hapus crime type dengan ID: ${id}`);
               } else {
                  toast.error(reqdel.message || `Gagal hapus crime type dengan ID: ${id}`);
               }
            } catch (error) {
               toast.error(`Gagal hapus crime type dengan ID: ${id}`);
            }
         }

         fetchData();
         table.onUpdatePageDeleteRows(dataInPage.length, dataFiltered.length);
      } catch (error) {
         toast.error('Terjadi kesalahan saat menghapus data!');
      }
   }, [table, dataInPage.length, dataFiltered.length]);

   const handleEditRow = (crimeType: CrimeTypeData) => {
      setCurrentCrimeType(crimeType);
      editDialog.onTrue();
   };

   const renderFormAdd = () => (
      <CrimeTypeCUForm
         open={addDialog.value}
         onSuccess={() => fetchData()}
         onClose={addDialog.onFalse}
      />
   );

   const renderFormEdit = () => (
      <CrimeTypeCUForm
         open={editDialog.value}
         currentCrimeType={currentCrimeType}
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
               heading="Crime Types"
               links={[
                  { name: 'Dashboard', href: paths.dashboard.root },
                  { name: 'Crime Type', href: paths.dashboard.crime_types.root },
                  { name: 'List' },
               ]}
               action={
                  <Button
                     onClick={addDialog.onTrue}
                     variant="contained"
                     startIcon={<Iconify icon="mingcute:add-line" />}
                  >
                     Add Crime Type
                  </Button>
               }
               sx={{ mb: { xs: 3, md: 5 } }}
            />

            <Card>
               <Box sx={{ p: 2.5 }}>
                  <TextField
                     placeholder="Search by name..."
                     value={currentFilters.name}
                     onChange={(e) => {
                        updateFilters({ name: e.target.value });
                        table.onResetPage();
                     }}
                     InputProps={{
                        startAdornment: (
                           <Iconify icon="eva:search-fill" sx={{ color: 'text.disabled', mr: 1 }} />
                        ),
                     }}
                  />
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
