import { type TableHTMLAttributes, type ThHTMLAttributes, type TdHTMLAttributes } from 'react';
import { clsx } from 'clsx';

interface Column<T> {
  key: string;
  header: string;
  render?: (row: T, index: number) => React.ReactNode;
  className?: string;
  width?: string;
}

interface AccessibleTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (row: T) => string;
  caption?: string;
  summary?: string;
  striped?: boolean;
  hoverable?: boolean;
  bordered?: boolean;
  compact?: boolean;
  className?: string;
  emptyMessage?: string;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  onSort?: (key: string) => void;
  onRowClick?: (row: T) => void;
}

export function AccessibleTable<T>({
  columns,
  data,
  keyExtractor,
  caption,
  summary,
  striped = true,
  hoverable = true,
  bordered = true,
  compact = false,
  className,
  emptyMessage = 'No data available',
  sortBy,
  sortOrder,
  onSort,
  onRowClick
}: AccessibleTableProps<T>) {
  const tableId = `table-${Math.random().toString(36).substr(2, 9)}`;
  
  return (
    <div className={clsx('overflow-x-auto', className)} role="region" aria-label={caption || 'Data table'} tabIndex={0}>
      <table
        className={clsx(
          'w-full text-sm',
          striped && 'bg-white',
          bordered && 'border border-gray-200',
          compact && 'text-xs'
        )}
        id={tableId}
        {...(summary ? { summary } : {})}
      >
        {caption && (
          <caption className="sr-only">{caption}</caption>
        )}
        <thead className={clsx('bg-gray-50', bordered && 'border-b border-gray-200')}>
          <tr>
            {columns.map((column, index) => (
              <th
                key={column.key}
                scope="col"
                className={clsx(
                  'px-4 py-3 text-left font-medium text-gray-500 uppercase tracking-wider',
                  bordered && 'border-r border-gray-200 last:border-r-0',
                  column.className,
                  onSort && column.key !== 'actions' && 'cursor-pointer hover:bg-gray-100 select-none'
                )}
                style={{ width: column.width }}
                onClick={() => onSort && column.key !== 'actions' && onSort(column.key)}
                aria-sort={sortBy === column.key ? (sortOrder === 'asc' ? 'ascending' : 'descending') : 'none'}
              >
                <div className="flex items-center space-x-1">
                  <span>{column.header}</span>
                  {onSort && column.key !== 'actions' && sortBy === column.key && (
                    <span aria-hidden="true">
                      {sortOrder === 'asc' ? '↑' : '↓'}
                    </span>
                  )}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody className={clsx('divide-y divide-gray-100', hoverable && 'divide-gray-100')}>
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-4 py-12 text-center text-gray-500"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((row, rowIndex) => (
              <tr
                key={keyExtractor(row)}
                className={clsx(
                  striped && rowIndex % 2 === 1 && 'bg-gray-50',
                  hoverable && 'hover:bg-gray-50 transition-colors',
                  onRowClick && 'cursor-pointer'
                )}
                onClick={() => onRowClick && onRowClick(row)}
                onKeyDown={(e) => {
                  if (onRowClick && (e.key === 'Enter' || e.key === ' ')) {
                    e.preventDefault();
                    onRowClick(row);
                  }
                }}
                tabIndex={onRowClick ? 0 : undefined}
                role={onRowClick ? 'button' : undefined}
                aria-label={onRowClick ? `View details for ${keyExtractor(row)}` : undefined}
              >
                {columns.map((column) => (
                  <td
                    key={column.key}
                    className={clsx(
                      'px-4 py-3 text-gray-900',
                      bordered && 'border-r border-gray-200 last:border-r-0',
                      column.className
                    )}
                    style={{ width: column.width }}
                  >
                    {column.render 
                      ? column.render(row, rowIndex) 
                      : (row as any)[column.key] !== undefined
                        ? String((row as any)[column.key])
                        : '—'
                    }
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
      
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {data.length === 0 ? 'No data available' : `${data.length} rows`}
      </div>
    </div>
  );
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  showPageNumbers = true,
  maxPageNumbers = 5
}: {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  showPageNumbers?: boolean;
  maxPageNumbers?: number;
}) {
  if (totalPages <= 1) return null;
  
  const pages = showPageNumbers ? getPageNumbers(currentPage, totalPages, maxPageNumbers) : [];
  
  return (
    <nav className="flex items-center justify-between px-4 py-3 border-t border-gray-200" aria-label="Pagination">
      <div className="flex items-center space-x-2">
        <button
          onClick={() => onPageChange(currentPage - 1)}
          disabled={currentPage === 1}
          className="p-2 text-gray-500 hover:text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg hover:bg-gray-100"
          aria-label="Previous page"
          aria-disabled={currentPage === 1}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
        </button>
        
        {showPageNumbers && (
          <div className="flex items-center space-x-1" role="navigation" aria-label="Page numbers">
            {pages.map((page, index) => {
              if (page === '...') {
                return (
                  <span key={`ellipsis-${index}`} className="px-2 text-gray-400" aria-hidden="true">
                    ...
                  </span>
                );
              }
              return (
                <button
                  key={page}
                  onClick={() => onPageChange(page)}
                  className={`px-3 py-1 rounded-lg text-sm font-medium transition-colors ${
                    page === currentPage
                      ? 'bg-primary-600 text-white'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                  }`}
                  aria-label={`Page ${page}`}
                  aria-current={page === currentPage ? 'page' : undefined}
                >
                  {page}
                </button>
              );
            })}
          </div>
        )}
        
        <button
          onClick={() => onPageChange(currentPage + 1)}
          disabled={currentPage === totalPages}
          className="p-2 text-gray-500 hover:text-gray-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg hover:bg-gray-100"
          aria-label="Next page"
          aria-disabled={currentPage === totalPages}
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </button>
      </div>
      
      <div className="text-sm text-gray-500" aria-live="polite">
        Page {currentPage} of {totalPages}
      </div>
    </nav>
  );
}

function getPageNumbers(currentPage: number, totalPages: number, maxPages: number): (number | '...')[] {
  if (totalPages <= maxPages) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  
  const pages: (number | '...')[] = [];
  const half = Math.floor(maxPages / 2);
  
  let start = Math.max(1, currentPage - half);
  let end = Math.min(totalPages, start + maxPages - 1);
  
  if (end - start + 1 < maxPages) {
    start = Math.max(1, end - maxPages + 1);
  }
  
  if (start > 1) {
    pages.push(1);
    if (start > 2) pages.push('...');
  }
  
  for (let i = start; i <= end; i++) {
    pages.push(i);
  }
  
  if (end < totalPages) {
    if (end < totalPages - 1) pages.push('...');
    pages.push(totalPages);
  }
  
  return pages;
}