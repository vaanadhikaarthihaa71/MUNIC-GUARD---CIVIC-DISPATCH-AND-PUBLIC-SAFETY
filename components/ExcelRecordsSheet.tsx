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
      <div className="bg-white rounded-3xl border-2 border-emerald-700/60 shadow-2xl overflow-hidden flex flex-col">
        
        {/* 1. GREEN EXCEL TITLE BAR */}
        <div className="bg-emerald-800 text-white px-4 py-2.5 flex items-center justify-between border-b border-emerald-900 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-white text-emerald-800 font-black flex items-center justify-center text-xs shadow">
              <span className="font-serif font-black">X</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black tracking-wide text-white font-mono">
                  Municipal_Guard_Records.xlsx
                </span>
                <span className="bg-emerald-950/70 text-emerald-200 border border-emerald-600/60 text-[8px] font-mono px-2 py-0.2 rounded font-bold uppercase">
                  Excel Workbook &bull; Saved
                </span>
              </div>
              <p className="text-[8.5px] text-emerald-200/90 font-mono">
                {filteredReports.length} Rows &bull; Munic Guard Civic Grievance & Dispatch Records Database
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleDownloadXlsx}
              className="bg-emerald-500 hover:bg-emerald-400 text-emerald-950 px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md active:scale-95 transition-all"
              title="Download Microsoft Excel .xlsx spreadsheet"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download .XLSX</span>
            </button>
          </div>
        </div>

        {/* 2. EXCEL RIBBON & QUICK CONTROLS */}
        <div className="bg-slate-100 border-b border-slate-300 p-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          {/* Action Buttons */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={handleDownloadXlsx}
              className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white rounded-lg text-[9.5px] font-black uppercase tracking-wider flex items-center gap-1.5 shadow-sm active:scale-95 transition-all"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Save as Excel (.xlsx)</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadCsv}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-xs active:scale-95 transition-all"
            >
              <Download className="w-3.5 h-3.5 text-slate-500" />
              <span>Export CSV</span>
            </button>

            <button
              type="button"
              onClick={handleCopyTsv}
              className="px-3 py-1.5 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 rounded-lg text-[9.5px] font-bold uppercase tracking-wider flex items-center gap-1.5 shadow-xs active:scale-95 transition-all"
              title="Copy table data to paste directly into Excel or Google Sheets"
            >
              {copiedTsv ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-500" />}
              <span>{copiedTsv ? 'Copied Table!' : 'Copy for Excel/Sheets'}</span>
            </button>

            {onResetDemoData && (
              <button
                type="button"
                onClick={onResetDemoData}
                className="px-2.5 py-1.5 bg-amber-100 hover:bg-amber-200 text-amber-900 border border-amber-300 rounded-lg text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all"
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
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search cell / keyword..."
                className="w-full bg-white border border-slate-300 rounded-lg pl-8 pr-2.5 py-1.5 text-[10px] text-slate-800 placeholder-slate-400 font-mono focus:outline-none focus:ring-1 focus:ring-emerald-600 focus:border-emerald-600"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-[10px] text-slate-700 font-bold focus:outline-none focus:ring-1 focus:ring-emerald-600"
            >
              <option value="All">All Categories</option>
              {Object.values(Category).map(cat => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        </div>

        {/* 3. EXCEL FORMULA BAR */}
        <div className="bg-white border-b border-slate-300 px-3 py-1.5 flex items-center gap-2 text-xs font-mono select-none shrink-0">
          {/* Cell Address Name Box */}
          <div className="w-16 px-2 py-1 bg-slate-50 border border-slate-300 rounded text-center font-bold text-slate-800 text-[10px] shadow-inner">
            {cellAddress}
          </div>

          {/* Function fx symbol */}
          <div className="text-slate-400 font-serif italic font-bold text-sm px-1 border-r border-slate-300 pr-2">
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
                      } hover:bg-emerald-50/50`}
                    >
                      {/* Row Index Number (Excel Row Number Header) */}
                      <td className="sticky left-0 z-10 bg-slate-100 hover:bg-slate-200 border-r border-slate-300 p-2 text-center text-[9.5px] font-bold text-slate-500 select-none shadow-xs">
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
                            className={`p-2 border-r border-slate-200 truncate ${col.width} cursor-pointer transition-all ${
                              isSelected
                                ? 'outline-2 outline-emerald-600 -outline-offset-2 bg-emerald-50 text-emerald-950 font-bold'
                                : 'hover:bg-emerald-50/30'
                            }`}
                            title={cellVal}
                          >
                            {/* Special formatting for specific columns */}
                            {col.key === 'id' ? (
                              <span className="font-black text-indigo-900 font-mono flex items-center gap-1">
                                {report.bookingSource === 'IVR_BUTTON_PHONE' && (
                                  <span className="bg-amber-400 text-slate-950 text-[7px] font-black px-1 py-0.5 rounded leading-none shrink-0" title="Rural Button Phone IVR Booking (1800-419-6864)">
                                    📞 IVR
                                  </span>
                                )}
                                <span>{cellVal}</span>
                              </span>
                            ) : col.key === 'priority' ? (
                              <span className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold font-sans uppercase ${
                                cellVal.toLowerCase().includes('critical') || cellVal.toLowerCase().includes('high')
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}>
                                {cellVal}
                              </span>
                            ) : col.key === 'status' ? (
                              <span className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold font-sans uppercase ${
                                cellVal.toLowerCase().includes('escalated')
                                  ? 'bg-rose-600 text-white'
                                  : cellVal.toLowerCase().includes('resolved')
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-indigo-100 text-indigo-800'
                              }`}>
                                {cellVal}
                              </span>
                            ) : col.key === 'email' ? (
                              <span className="text-indigo-600 hover:underline font-mono">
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
            <tfoot className="bg-slate-100 border-t-2 border-slate-400 font-bold text-slate-800 sticky bottom-0 z-10 select-none">
              <tr>
                <td className="sticky left-0 z-20 bg-slate-200 border-r border-slate-400 p-2 text-center text-[9px] text-slate-600">
                  ∑
                </td>
                <td className="p-2 border-r border-slate-300 font-black text-emerald-800 font-mono">
                  =COUNTA ({filteredReports.length})
                </td>
                <td className="p-2 border-r border-slate-300 text-slate-500 font-normal">
                  Total Records
                </td>
                <td className="p-2 border-r border-slate-300 text-slate-500 font-normal">
                  {new Set(filteredReports.map(r => r.category)).size} Categories
                </td>
                <td className="p-2 border-r border-slate-300 text-slate-500 font-normal truncate">
                  Munic Guard Civic Records
                </td>
                <td className="p-2 border-r border-slate-300 text-rose-700 font-mono font-bold">
                  {filteredReports.filter(r => r.urgencyLevel === 'High' || r.urgencyLevel === 'CRITICAL').length} Critical
                </td>
                <td className="p-2 border-r border-slate-300 text-slate-500 font-normal truncate">
                  Municipal Corporation
                </td>
                <td className="p-2 border-r border-slate-300 text-slate-500 font-normal truncate">
                  Official Department Channels
                </td>
                <td className="p-2 border-r border-slate-300 text-slate-500 font-normal">
                  Munic Guard Area Boundary
                </td>
                <td className="p-2 border-r border-slate-300 text-slate-500 font-normal">
                  Location Recorded
                </td>
                <td className="p-2 border-r border-slate-300 text-emerald-700 font-mono font-bold">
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
        <div className="bg-slate-100 border-t border-slate-300 p-2 flex items-center justify-between text-[10px] text-slate-600 shrink-0 select-none">
          {/* Sheet tabs */}
          <div className="flex items-center gap-1">
            <div className="bg-white border-t-2 border-emerald-600 px-3 py-1 text-slate-900 font-bold flex items-center gap-1.5 shadow-xs rounded-t">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
              <span>Civic_Grievance_Records</span>
            </div>
            <div className="px-2 py-1 text-slate-400 hover:text-slate-600 cursor-pointer">
              <span>+</span>
            </div>
          </div>

          {/* Excel Status indicators */}
          <div className="flex items-center gap-3 font-mono text-[9px] text-slate-500">
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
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
