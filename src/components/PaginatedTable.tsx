import { useState, useEffect, useRef } from 'react';
import { DataTable } from 'primereact/datatable';
import { Column } from 'primereact/column';
import type { DataTablePageEvent } from 'primereact/datatable';
import { OverlayPanel } from 'primereact/overlaypanel';
import { InputText } from 'primereact/inputtext';
import { Button } from 'primereact/button';

interface ArtInfo {
  id: number;
  title: string;
  artist_display: string;
  place_of_origin: string;
  date_start: number;
  date_end: number;
  inscriptions: string;
}

export default function PaginatedTable() {
  const [artInfo, setArtInfo] = useState<ArtInfo[]>([]);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState<boolean>(false);
  const [totalRecords, setTotalRecords] = useState<number>(0);
  const [page, setPage] = useState<number>(0);
  const [selectCount, setSelectCount] = useState('');
  const rowsPerPage = 12;

  const overlay = useRef<OverlayPanel>(null);

  // Fetch data for a specific page
  const fetchData = (pageNumber: number): Promise<ArtInfo[]> => {
    return fetch(`https://api.artic.edu/api/v1/artworks?page=${pageNumber + 1}`)
      .then((res) => res.json())
      .then((data) => {
        if (pageNumber === page) {
          setArtInfo(data.data);
        }
        setTotalRecords(data.pagination.total);
        return data.data;
      });
  };

  // Fetch data whenever page changes
  useEffect(() => {
    setLoading(true);
    fetchData(page).finally(() => setLoading(false));
  }, [page]);

  // Handle page change
  const handlePageChange = (e: DataTablePageEvent) => {
    if (typeof e.page === 'number') {
      setPage(e.page);
    }
  };

  //Automatically select rows from multiple pages — parallel fetching
  const handleAutoSelect = async () => {
    const num = parseInt(selectCount);
    if (isNaN(num) || num <= 0) return;

    overlay.current?.hide(); // close overlay immediately
    setLoading(true); // show spinner while processing

    const pagesToFetch = Math.ceil(num / rowsPerPage);

    try {
      // Run all requests in parallel for instant performance
      const pagePromises = Array.from({ length: pagesToFetch }, (_, i) => fetchData(i));
      const allPages = await Promise.allSettled(pagePromises);

      // Collect successful responses
      const selected: ArtInfo[] = allPages
        .filter((p): p is PromiseFulfilledResult<ArtInfo[]> => p.status === 'fulfilled')
        .flatMap((p) => p.value);

      // Limit to the requested number
      const trimmed = selected.slice(0, num);
      const newIds = new Set(trimmed.map((item) => item.id));

      setSelectedIds(newIds);
    } catch (err) {
      console.error('Auto-select failed:', err);
    } finally {
      setLoading(false);
    }
  };

  // Custom header for Title column
  const headerTemplate = () => (
    <div
      style={{
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        position: 'relative',
        display: 'flex',
      }}
    >
      <Button icon="pi pi-chevron-down" text onClick={(e) => overlay.current?.toggle(e)} />
      <span style={{ position: 'absolute', left: '90%', top: '30%' }}>Title</span>

      <OverlayPanel ref={overlay}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <InputText
            value={selectCount}
            onChange={(e) => setSelectCount(e.target.value)}
            placeholder="Enter number of rows"
          />
          <Button label="Submit" onClick={handleAutoSelect} />
        </div>
      </OverlayPanel>
    </div>
  );

  return (
    <div className="card">
      <DataTable
        value={artInfo}
        paginator
        lazy
        loading={loading}
        totalRecords={totalRecords}
        rows={rowsPerPage}
        first={page * rowsPerPage}
        onPage={handlePageChange}
        selection={artInfo.filter((item) => selectedIds.has(item.id))}
        onSelectionChange={(e: { value: ArtInfo[] }) => {
          const updatedIds = new Set(selectedIds);
          artInfo.forEach((item) => {
            if (e.value.some((v) => v.id === item.id)) {
              updatedIds.add(item.id);
            } else {
              updatedIds.delete(item.id);
            }
          });
          setSelectedIds(updatedIds);
        }}
        selectionMode="checkbox"
        dataKey="id"
        tableStyle={{ minWidth: '50rem' }}
      >
        <Column selectionMode="multiple" headerStyle={{ width: '1%' }} />
        <Column field="title" header={headerTemplate} style={{ width: '10%' }} />
        <Column field="artist_display" header="Artist" style={{ width: '10%' }} />
        <Column field="place_of_origin" header="Place of origin" style={{ width: '10%' }} />
        <Column field="date_start" header="Start Date" style={{ width: '10%' }} />
        <Column field="inscriptions" header="Inscription" style={{ width: '10%' }} />
        <Column field="date_end" header="End Date" style={{ width: '10%' }} />
      </DataTable>
    </div>
  );
}
