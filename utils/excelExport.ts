import * as XLSX from 'xlsx';
import { Report } from '../types';

export interface ExcelCivicRow {
  'Case ID': string;
  'Date & Time': string;
  'Category': string;
  'Detected Civic Defect': string;
  'Priority / Urgency': string;
  'Assigned Department': string;
  'Officer Email': string;
  'Manual Address / Landmark': string;
  'Latitude': number | string;
  'Longitude': number | string;
  'Status': string;
  'AI Forensic Analysis': string;
  'Reporter': string;
  'Days Elapsed': number;
}

export function formatReportsForExcel(reports: Report[]): ExcelCivicRow[] {
  return reports.map(r => {
    const days = Math.floor((Date.now() - r.timestamp) / (1000 * 60 * 60 * 24));
    return {
      'Case ID': r.id,
      'Date & Time': new Date(r.timestamp).toLocaleString(),
      'Category': r.category,
      'Detected Civic Defect': r.detectedIssue || r.description,
      'Priority / Urgency': r.urgencyLevel || 'High',
      'Assigned Department': r.department?.name || 'Municipal Works / PWD',
      'Officer Email': r.department?.email || 'municipal.grievance@tn.gov.in',
      'Manual Address / Landmark': r.location?.manualAddress || 'Trichy District Jurisdiction',
      'Latitude': r.location?.latitude ? Number(r.location.latitude.toFixed(6)) : 'N/A',
      'Longitude': r.location?.longitude ? Number(r.location.longitude.toFixed(6)) : 'N/A',
      'Status': r.status,
      'AI Forensic Analysis': r.aiAnalysis || 'Visual inspection verified',
      'Reporter': r.reporterName || 'Citizen Sentinel',
      'Days Elapsed': days
    };
  });
}

export function downloadExcelWorkbook(reports: Report[], filename = 'Municipal_Guard_Records.xlsx') {
  const data = formatReportsForExcel(reports);
  const worksheet = XLSX.utils.json_to_sheet(data);

  // Set column widths for readability in Excel
  worksheet['!cols'] = [
    { wch: 14 }, // Case ID
    { wch: 20 }, // Date & Time
    { wch: 18 }, // Category
    { wch: 32 }, // Defect
    { wch: 14 }, // Priority
    { wch: 34 }, // Department
    { wch: 28 }, // Email
    { wch: 35 }, // Address
    { wch: 12 }, // Lat
    { wch: 12 }, // Lng
    { wch: 14 }, // Status
    { wch: 50 }, // AI Analysis
    { wch: 18 }, // Reporter
    { wch: 12 }  // Days
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Civic_Grievance_Records');
  XLSX.writeFile(workbook, filename);
}

export function downloadCsvFile(reports: Report[], filename = 'Municipal_Guard_Records.csv') {
  const data = formatReportsForExcel(reports);
  const worksheet = XLSX.utils.json_to_sheet(data);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  
  // Prepend UTF-8 BOM so Excel opens accented characters and symbols correctly
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.setAttribute('href', url);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
