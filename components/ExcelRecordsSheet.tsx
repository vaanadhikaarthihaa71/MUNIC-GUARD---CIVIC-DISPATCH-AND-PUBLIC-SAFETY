import React, { useState } from 'react';
import { Report, ReportStatus, Category } from '../types';
import { 
  Download, 
  FileSpreadsheet, 
  Search, 
  Copy, 
  Check, 
  Filter, 
  RefreshCw, 
  Table, 
  CheckCircle,
  AlertTriangle,
  FileText,
  ExternalLink,
  ChevronDown
} from 'lucide-react';
import { downloadExcelWorkbook, downloadCsvFile, formatReportsForExcel } from '../utils/excelExport';
import { BRAND_NAME, BRAND_TAGLINE } from './BrandLockup';

interface ExcelRecordsSheetProps {
  reports: Report[];
  onSelectReport?: (report: Report) => void;
  onResetDemoData?: () => void;
}

export const ExcelRecordsSheet: React.FC<ExcelRecordsSheetProps> = ({
  reports,
  onSelectReport,
  onResetDemoData
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('All');
  const [selectedCell, setSelectedCell] = useState<{ row: number; colKey: string; val: string }>({
    row: 1,
    colKey: 'Case ID',
    val: reports[0]?.id || ''
  });
  const [copiedTsv, setCopiedTsv] = useState(false);
  const [downloadSuccess, setDownloadSuccess] = useState<string | null>(null);

  // Column definitions for the Excel Grid
  const columns = [
    { letter: 'A', key: 'id', label: 'Case ID', width: 'w-28 min-w-[110px]' },
    { letter: 'B', key: 'date', label: 'Date & Time', width: 'w-36 min-w-[140px]' },
    { letter: 'C', key: 'category', label: 'Category', width: 'w-32 min-w-[130px]' },
    { letter: 'D', key: 'defect', label: 'Identified Civic Defect', width: 'w-64 min-w-[240px]' },
    { letter: 'E', key: 'priority', label: 'Urgency', width: 'w-24 min-w-[90px]' },
    { letter: 'F', key: 'department', label: 'Assigned Department', width: 'w-56 min-w-[200px]' },
    { letter: 'G', key: 'email', label: 'Official Target Mail', width: 'w-52 min-w-[200px]' },
    { letter: 'H', key: 'location', label: 'Location / Landmark', width: 'w-60 min-w-[220px]' },
    { letter: 'I', key: 'gps', label: 'GPS (Lat, Lng)', width: 'w-36 min-w-[140px]' },
    { letter: 'J', key: 'status', label: 'Status', width: 'w-28 min-w-[100px]' },
    { letter: 'K', key: 'analysis', label: 'Assessment Summary', width: 'w-80 min-w-[300px]' }
  ];

  // Filtering
  const filteredReports = reports.filter(r => {
    const matchesCategory = categoryFilter === 'All' || r.category === categoryFilter;
    const query = searchQuery.toLowerCase();
    const matchesQuery = 
      !query ||
      r.id.toLowerCase().includes(query) ||
      (r.detectedIssue || '').toLowerCase().includes(query) ||
      (r.description || '').toLowerCase().includes(query) ||
      (r.department?.name || '').toLowerCase().includes(query) ||
      (r.location?.manualAddress || '').toLowerCase().includes(query);
    return matchesCategory && matchesQuery;
  });

  const handleDownloadXlsx = () => {
    try {
      downloadExcelWorkbook(filteredReports, `Municipal_Guard_Records_${new Date().toISOString().slice(0, 10)}.xlsx`);
      setDownloadSuccess('Excel (.xlsx) downloaded successfully!');
      setTimeout(() => setDownloadSuccess(null), 3000);
    } catch (e) {
      console.error(e);
      alert('Error exporting Excel sheet. Please try CSV export.');
    }
  };

  const handleDownloadCsv = () => {
    try {
      downloadCsvFile(filteredReports, `Municipal_Guard_Records_${new Date().toISOString().slice(0, 10)}.csv`);
      setDownloadSuccess('CSV spreadsheet downloaded!');
      setTimeout(() => setDownloadSuccess(null), 3000);
    } catch (e) {
      console.error(e);
      alert('Error exporting CSV.');
    }
  };

  const handleCopyTsv = () => {
    const formatted = formatReportsForExcel(filteredReports);
    if (formatted.length === 0) return;
    const headers = Object.keys(formatted[0]).join('\t');
    const rows = formatted.map(row => Object.values(row).join('\t')).join('\n');
    const fullTsv = `${headers}\n${rows}`;
    navigator.clipboard?.writeText(fullTsv)?.catch(() => {});
    setCopiedTsv(true);
    setTimeout(() => setCopiedTsv(false), 2500);
  };

  const getCellVal = (r: Report, key: string): string => {
    switch (key) {
      case 'id': return r.id;
      case 'date': return new Date(r.timestamp).toLocaleString();
      case 'category': return r.category;
      case 'defect': return r.detectedIssue || r.description;
      case 'priority': return r.urgencyLevel || 'High';
      case 'department': return r.department?.name || 'Municipal Works / PWD';
      case 'email': return r.department?.email || 'municipal.grievance@tn.gov.in';
      case 'location': return r.location?.manualAddress || 'Trichy District Jurisdiction';
      case 'gps': return r.location?.latitude ? `${r.location.latitude.toFixed(4)}, ${r.location.longitude.toFixed(4)}` : 'N/A';
      case 'status': return r.status;
      case 'analysis': return r.aiAnalysis || 'Visual inspection verified';
      default: return '';
    }
  };

  // Find column letter of selected cell
  const selectedColObj = columns.find(c => c.label === selectedCell.colKey || c.key === selectedCell.colKey) || columns[0];
  const cellAddress = `${selectedColObj.letter}${selectedCell.row}`;

  return (
    <div className="space-y-4">
      {/* EXCEL APPLICATION WINDOW FRAME */}
      <div className="mg-card overflow-hidden flex flex-col">
        
        {/* 1. WORKBOOK TITLE BAR */}
        <div className="bg-blue-700 text-white px-4 py-3 flex items-center justify-between border-b border-blue-800/40 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-white text-blue-700 font-bold flex items-center justify-center text-xs shadow-xs">
              <FileSpreadsheet className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-bold tracking-wide text-white font-mono">
                  Municipal_Guard_Records.xlsx
                </span>
                <span className="bg-blue-800/80 text-blue-100 border border-blue-500/40 text-[8.5px] font-mono px-2 py-0.5 rounded-lg font-semibold uppercase">
                  Excel Workbook &bull; Saved
                </span>
              </div>
              <p className="text-[9px] text-blue-100 font-mono tabular-nums">
                {filteredReports.length} Rows &bull; {BRAND_NAME} &bull; {BRAND_TAGLINE}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadXlsx}
              className="bg-white hover:bg-blue-50 text-blue-800 px-3.5 py-2 rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors shadow-xs"
              title="Download Microsoft Excel .xlsx spreadsheet"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .XLSX</span>
            </button>
          </div>
        </div>

        {/* 2. EXCEL RIBBON & QUICK CONTROLS */}
        <div className="bg-slate-50/80 border-b border-slate-200/80 p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadXlsx}
              className="px-3.5 py-2 bg-blue-700 hover:bg-blue-800 text-white rounded-xl text-[10px] font-bold uppercase tracking-wider flex items-center gap-1.5 transition-colors shadow-xs"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Save as Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-3 py-2 bg-white hover:bg-blue-50 text-slate-700 border border-slate-200 rounded-xl text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-blue-700" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={handleCopyTsv}
              className="px-3 py-2 bg-white hover:bg-blue-50 text-slate-700 border border-slate-200 rounded-xl text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1.5 transition-colors"
              title="Copy table data to paste directly into Excel or Google Sheets"
            >
              {copiedTsv ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5 text-blue-700" />}
              <span>{copiedTsv ? 'Copied Table!' : 'Copy for Excel/Sheets'}</span>
            </button>

            {onResetDemoData && (
              <button
                type="button"
                onClick={onResetDemoData}
                className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 rounded-xl text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1 transition-colors"
                title="Reload demo civic records"
              >
                <RefreshCw className="w-3 h-3 text-amber-700" />
                <span>Reload Data</span>
              </button>
            )}
          </div>

          {/* Search Box & Category Filter */}
          <div className="flex items-center gap-2 flex-1 sm:flex-initial">
            <div className="relative flex-1 sm:w-48">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cell / keyword..."
                className="w-full bg-white border border-slate-200 rounded-xl pl-8 pr-3 py-2 text-[10.5px] text-slate-800 placeholder-slate-400 font-mono focus:outline-none focus:ring-1 focus:ring-blue-700 focus:border-blue-700"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-white border border-slate-200 rounded-xl px-2.5 py-2 text-[10.5px] text-slate-700 font-semibold focus:outline-none focus:ring-1 focus:ring-blue-700"
            >
              <option value="All">All Categories</option>
              {Object.values(Category).map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>

        {/* 3. EXCEL FORMULA BAR */}
        <div className="bg-white border-b border-slate-200 px-3 py-2 flex items-center gap-2 text-xs font-mono select-none shrink-0">
          {/* Cell Address Name Box */}
          <div className="w-16 px-2 py-1 bg-slate-50 border border-slate-200 rounded-lg text-center font-bold text-slate-800 text-[10px]">
            {cellAddress}
          </div>

          {/* Function fx symbol */}
          <div className="text-slate-400 font-serif italic font-bold text-sm px-1 border-r border-slate-200 pr-2">
            fx
          </div>

          {/* Active Formula / Cell Value */}
          <div className="flex-1 px-2 py-0.5 text-[10.5px] text-slate-800 truncate font-mono select-text bg-white">
            {selectedCell.val ? `"${selectedCell.val}"` : '=COUNTA(A2:A' + (reports.length + 1) + ')'}
          </div>

          <div className="text-[9px] text-slate-400 hidden md:block">
            Click any cell to inspect or copy
          </div>
        </div>

        {downloadSuccess && (
          <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-1.5 text-[10px] font-bold text-emerald-800 flex items-center gap-2">
            <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span>{downloadSuccess}</span>
          </div>
        )}

        {/* 4. SPREADSHEET TABLE GRID CONTAINER */}
        <div className="overflow-x-auto max-h-[62vh] overflow-y-auto bg-slate-200 select-text border-collapse">
          <table className="w-full border-collapse text-left font-mono text-[10.5px] bg-white">
            {/* Sticky Excel Column Header: A, B, C, D... */}
            <thead className="sticky top-0 z-20 bg-slate-100 select-none shadow-xs">
              <tr className="border-b border-slate-300">
                {/* Top-left corner cell */}
                <th className="w-12 min-w-[48px] bg-slate-200/90 border-r border-b border-slate-300 p-2 text-center text-[9px] font-bold text-slate-500 sticky left-0 z-30">
                  <span className="text-slate-400 font-mono">◢</span>
                </th>
                {columns.map(col => (
                  <th
                    key={col.letter}
                    className={`${col.width} border-r border-b border-slate-300 p-2 text-slate-700 font-bold bg-slate-100 hover:bg-slate-200/80 transition-colors`}
                  >
                    <div className="flex flex-col">
                      <span className="text-[9px] text-slate-400 font-bold text-center block mb-0.5">
                        {col.letter}
                      </span>
                      <span className="text-[10px] text-slate-800 font-black truncate">
                        {col.label}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredReports.length === 0 ? (
                <tr>
                  <td colSpan={columns.length + 1} className="p-8 text-center bg-white text-slate-500 font-sans text-xs">
                    No matching records found. Try modifying your search or filter.
                  </td>
                </tr>
              ) : (
                filteredReports.map((report, idx) => {
                  const rowNum = idx + 2; // Row 1 is header
                  const isEven = idx % 2 === 0;

                  return (
                    <tr
                      key={report.id}
                      className={`border-b border-slate-200 transition-colors ${
                        isEven ? 'bg-white' : 'bg-slate-50/70'
                      } hover:bg-blue-50/50`}
                    >
                      {/* Row Index Number (Excel Row Number Header) */}
                      <td className="sticky left-0 z-10 bg-slate-100 hover:bg-slate-200 border-r border-slate-300 p-2 text-center text-[9.5px] font-bold text-slate-500 select-none tabular-nums">
                        {rowNum}
                      </td>

                      {/* Column Cells */}
                      {columns.map(col => {
                        const cellVal = getCellVal(report, col.key);
                        const isSelected = selectedCell.row === rowNum && selectedCell.colKey === col.key;

                        return (
                          <td
                            key={col.key}
                            onClick={() => {
                              setSelectedCell({
                                row: rowNum,
                                colKey: col.key,
                                val: cellVal
                              });
                            }}
                            className={`p-2 border-r border-slate-200 truncate ${col.width} cursor-pointer transition-colors ${
                              isSelected
                                ? 'outline-2 outline-blue-700 -outline-offset-2 bg-blue-50 text-blue-950 font-bold'
                                : 'hover:bg-blue-50/30'
                            }`}
                            title={cellVal}
                          >
                            {/* Special formatting for specific columns */}
                            {col.key === 'id' ? (
                              <span className="font-bold text-blue-900 font-mono flex items-center gap-1 tabular-nums">
                                {report.bookingSource === 'IVR_BUTTON_PHONE' && (
                                  <span className="bg-amber-100 text-amber-900 border border-amber-300 text-[7.5px] font-bold px-1.5 py-0.5 rounded-lg leading-none shrink-0" title="Rural Button Phone IVR Booking (1800-419-6864)">
                                    IVR
                                  </span>
                                )}
                                <span>{cellVal}</span>
                              </span>
                            ) : col.key === 'priority' ? (
                              <span className={`px-2 py-0.5 rounded-lg text-[8.5px] font-bold font-sans uppercase border ${
                                cellVal.toLowerCase().includes('critical') || cellVal.toLowerCase().includes('high')
                                  ? 'bg-red-50 text-red-700 border-red-200'
                                  : 'bg-amber-50 text-amber-800 border-amber-200'
                              }`}>
                                {cellVal}
                              </span>
                            ) : col.key === 'status' ? (
                              <span className={`px-2 py-0.5 rounded-lg text-[8.5px] font-bold font-sans uppercase border ${
                                cellVal.toLowerCase().includes('escalated')
                                  ? 'bg-red-600 text-white border-red-600'
                                  : cellVal.toLowerCase().includes('resolved')
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  : 'bg-blue-50 text-blue-800 border-blue-200'
                              }`}>
                                {cellVal}
                              </span>
                            ) : col.key === 'email' ? (
                              <span className="text-blue-700 hover:underline font-mono">
                                {cellVal}
                              </span>
                            ) : (
                              <span className="text-slate-800">
                                {cellVal}
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Excel Total / Summary Row */}
            <tfoot className="bg-slate-50 border-t-2 border-slate-300 font-bold text-slate-800 sticky bottom-0 z-10 select-none">
              <tr>
                <td className="sticky left-0 z-20 bg-slate-100 border-r border-slate-300 p-2 text-center text-[9px] text-slate-600">
                  ∑
                </td>
                <td className="p-2 border-r border-slate-200 font-bold text-blue-800 font-mono tabular-nums">
                  =COUNTA ({filteredReports.length})
                </td>
                <td className="p-2 border-r border-slate-200 text-slate-500 font-normal">
                  Total Records
                </td>
                <td className="p-2 border-r border-slate-200 text-slate-500 font-normal">
                  {new Set(filteredReports.map(r => r.category)).size} Categories
                </td>
                <td className="p-2 border-r border-slate-200 text-slate-500 font-normal truncate">
                  Munic Guard Civic Records
                </td>
                <td className="p-2 border-r border-slate-200 text-red-700 font-mono font-bold tabular-nums">
                  {filteredReports.filter(r => r.urgencyLevel === 'High' || r.urgencyLevel === 'CRITICAL').length} Critical
                </td>
                <td className="p-2 border-r border-slate-200 text-slate-500 font-normal truncate">
                  Municipal Corporation
                </td>
                <td className="p-2 border-r border-slate-200 text-slate-500 font-normal truncate">
                  Official Department Channels
                </td>
                <td className="p-2 border-r border-slate-200 text-slate-500 font-normal">
                  Munic Guard Area Boundary
                </td>
                <td className="p-2 border-r border-slate-200 text-slate-500 font-normal">
                  Location Recorded
                </td>
                <td className="p-2 border-r border-slate-200 text-blue-700 font-mono font-bold">
                  Tracked Records
                </td>
                <td className="p-2 text-slate-400 font-normal text-[9px]">
                  End of Workbook Sheet
                </td>
              </tr>
            </tfoot>
          </table>
        </div>

        {/* 5. EXCEL BOTTOM SHEET TABS & STATUS BAR */}
        <div className="bg-slate-50/80 border-t border-slate-200 px-3 py-2 flex items-center justify-between text-[10px] text-slate-600 shrink-0 select-none">
          {/* Sheet tabs */}
          <div className="flex items-center gap-1">
            <div className="bg-white border border-slate-200 border-t border-t-blue-600 px-3 py-1.5 text-slate-900 font-bold flex items-center gap-1.5 rounded-lg shadow-xs">
              <span className="w-1.5 h-1.5 rounded-full bg-blue-700"></span>
              <span>Civic_Grievance_Records</span>
            </div>
            <div className="px-2 py-1 text-slate-400 hover:text-slate-600 cursor-pointer rounded-lg hover:bg-white transition-colors">
              <span>+</span>
            </div>
          </div>

          {/* Excel Status indicators */}
          <div className="flex items-center gap-3 font-mono text-[9px] text-slate-500 tabular-nums">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
              <span>READY</span>
            </span>
            <span className="hidden sm:inline">COUNT: {filteredReports.length}</span>
            <span className="hidden sm:inline">ZOOM: 100%</span>
          </div>
        </div>

      </div>
    </div>
  );
};

export default ExcelRecordsSheet;
