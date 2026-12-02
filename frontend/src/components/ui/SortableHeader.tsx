import { ChevronDown, ChevronUp } from 'lucide-react';

interface SortableHeaderProps {
  columnKey: string;
  label: string;
  sortable: boolean;
  sortBy: string;
  sortOrder: 'asc' | 'desc';
  onSort: (field: string) => void;
}

export function SortableHeader({
  columnKey,
  label,
  sortable,
  sortBy,
  sortOrder,
  onSort
}: SortableHeaderProps) {
  const isSorted = sortable && sortBy === columnKey;

  return (
    <th
      scope="col"
      aria-sort={sortable ? (isSorted ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none') : undefined}
      className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider"
    >
      {sortable ? (
        <button
          type="button"
          onClick={() => onSort(columnKey)}
          aria-label={`Sort by ${label}`}
          className="flex w-full items-center gap-1 rounded text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
        >
          <span>{label}</span>
          {isSorted && (sortOrder === 'asc'
            ? <ChevronUp className="w-4 h-4" aria-hidden="true" />
            : <ChevronDown className="w-4 h-4" aria-hidden="true" />)}
        </button>
      ) : (
        <span>{label}</span>
      )}
    </th>
  );
}
