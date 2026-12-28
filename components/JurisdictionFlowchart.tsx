import React, { useState } from 'react';
import { Building2, Shield, MapPin, CheckCircle, ChevronDown, ChevronUp, UserCheck, Layers, ArrowDown, Award, Navigation } from 'lucide-react';

export interface JurisdictionData {
  regionName: string;
  targetSector: string;
  latitude?: number;
  longitude?: number;
  jurisdiction: {
    title: string;
    level: string;
    code: string;
    administratorName: string;
    designation: string;
    office: string;
    phone: string;
  };
  division: {
    title: string;
    level: string;
    code: string;
    administratorName: string;
    designation: string;
    office: string;
  };
  subDivision: {
    title: string;
    level: string;
    code: string;
    ward: string;
    administratorName: string;
    designation: string;
    office: string;
  };
  actionCell: {
    title: string;
    administratorName: string;
    designation: string;
    email: string;
  };
}

export function resolveJurisdiction(address?: string, lat?: number, lng?: number): JurisdictionData {
  const addr = (address || '').toLowerCase();

  // 1. Dindigul District
  if (addr.includes('dindigul') || (lat && lat >= 10.1 && lat <= 10.65 && lng && lng >= 77.6 && lng <= 78.25)) {
    return {
      regionName: "Dindigul District & Municipal Corporation",
      targetSector: address || "Dindigul Central Municipal Jurisdiction, Tamil Nadu",
      latitude: lat || 10.3673,
      longitude: lng || 77.9803,
      jurisdiction: {
        title: "Dindigul District Administration",
        level: "Tier 1 • Apex District Jurisdiction",
        code: "TN-DGL-DIST-01",
        administratorName: "Thiru. S. Visakan, IAS / District Magistrate",
        designation: "District Collector & District Magistrate, Dindigul",
        office: "District Collectorate, Velu Nachiyar Complex, Dindigul - 624004",
        phone: "0451-2461199 / collr-dgl@nic.in",
      },
      division: {
        title: "Dindigul Revenue Division",
        level: "Tier 2 • Revenue / Executive Division",
        code: "DGL-REV-DIV-01",
        administratorName: "Thiru. K. Senthil Kumar",
        designation: "Revenue Divisional Officer (RDO) & Sub-Divisional Magistrate",
        office: "RDO Office, Sub-Collectorate, Dindigul Central",
      },
      subDivision: {
        title: "Dindigul Municipal Corporation & Taluk Civic Cell",
        level: "Tier 3 • Administrative Sub-Division & Civic Ward",
        code: "DGL-MC-WARD-04",
        ward: "Dindigul Municipal Ward Zone",
        administratorName: "Municipal Commissioner & Zonal Officer",
        designation: "Commissioner, Dindigul City Municipal Corporation",
        office: "Municipal Corporation Main Office, Dindigul",
      },
      actionCell: {
        title: "PWD Highways & Municipal Engineering Maintenance Cell",
        administratorName: "Er. P. Ramasamy",
        designation: "Assistant Executive Engineer (AEE) - Dindigul Roads Section",
        email: "pwd.engineering.roads@municipal.gov.in",
      },
    };
  }

  // 2. Tiruchirappalli (Trichy) District
  if (addr.includes('trichy') || addr.includes('tiruchirappalli') || addr.includes('samayapuram')) {
    return {
      regionName: "Tiruchirappalli District Administration",
      targetSector: address || "Tiruchirappalli Municipal & Highway Jurisdiction",
      latitude: lat || 10.7905,
      longitude: lng || 78.7047,
      jurisdiction: {
        title: "Tiruchirappalli (Trichy) District Administration",
        level: "Tier 1 • Apex District Jurisdiction",
        code: "TN-TRY-DIST-01",
        administratorName: "Tmt. M. Pradeep Kumar, IAS",
        designation: "District Collector & District Magistrate, Tiruchirappalli",
        office: "Collectorate Complex, Cantonment, Tiruchirappalli - 620001",
        phone: "0431-2415358 / collr-try@nic.in",
      },
      division: {
        title: "Tiruchirappalli / Lalgudi Revenue Division",
        level: "Tier 2 • Revenue / Executive Division",
        code: "TRY-REV-DIV-02",
        administratorName: "Thiru. S. Vaithilingam",
        designation: "Revenue Divisional Officer (RDO) & Sub-Divisional Magistrate",
        office: "Sub-Collector / RDO Complex, Tiruchirappalli",
      },
      subDivision: {
        title: "Tiruchirappalli City Corporation / Taluk Civic Section",
        level: "Tier 3 • Administrative Sub-Division & Civic Ward",
        code: "TRY-CORP-ZONE-03",
        ward: "Local Ward & Civic Zone",
        administratorName: "Zonal Officer & Tahsildar",
        designation: "Executive Officer & Assistant Commissioner",
        office: "Zonal Office, City Municipal Corporation",
      },
      actionCell: {
        title: "PWD & Highways / Municipal Civic Maintenance Cell",
        administratorName: "Er. V. Murugesan",
        designation: "Assistant Executive Engineer (AEE) - Municipal Section",
        email: "pwd.engineering.roads@municipal.gov.in",
      },
    };
  }

  // 3. Madurai District
  if (addr.includes('madurai')) {
    return {
      regionName: "Madurai District Administration",
      targetSector: address || "Madurai Corporation Civic Jurisdiction",
      latitude: lat || 9.9252,
      longitude: lng || 78.1198,
      jurisdiction: {
        title: "Madurai District Administration",
        level: "Tier 1 • Apex District Jurisdiction",
        code: "TN-MDU-DIST-01",
        administratorName: "District Collector & District Magistrate",
        designation: "Collectorate, Madurai",
        office: "District Collectorate, Madurai - 625020",
        phone: "0452-2531110 / collr-mdu@nic.in",
      },
      division: {
        title: "Madurai Revenue Division",
        level: "Tier 2 • Revenue / Executive Division",
        code: "MDU-REV-DIV-01",
        administratorName: "Revenue Divisional Officer",
        designation: "Sub-Divisional Magistrate & RDO",
        office: "RDO Complex, Madurai",
      },
      subDivision: {
        title: "Madurai City Municipal Corporation",
        level: "Tier 3 • Administrative Sub-Division & Civic Ward",
        code: "MDU-CORP-ZONE-01",
        ward: "Corporation Civic Ward",
        administratorName: "Assistant Commissioner & Zonal Officer",
        designation: "Madurai Municipal Corporation",
        office: "Corporation Office, Aringar Anna Maligai, Madurai",
      },
      actionCell: {
        title: "Madurai Corporation Works & Public Health Department",
        administratorName: "City Engineer",
        designation: "Executive Engineer - Public Works",
        email: "engineering.madurai@municipal.gov.in",
      },
    };
  }

  // 4. Default Civic Jurisdiction for any other city / GPS location
  return {
    regionName: "District Administration & Municipal Jurisdiction",
    targetSector: address || "Civic Administration Sector",
    latitude: lat,
    longitude: lng,
    jurisdiction: {
      title: "District Administration & Collectorate",
      level: "Tier 1 • Apex District Jurisdiction",
      code: "TN-GOV-DIST-APEX",
      administratorName: "District Collector & District Magistrate",
      designation: "Head of District Administration & Grievance Authority",
      office: "District Collectorate Headquarters",
      phone: "State Grievance Helpline: 1100 / collectorate@tn.gov.in",
    },
    division: {
      title: "Revenue Divisional Office (RDO)",
      level: "Tier 2 • Executive Sub-Division",
      code: "TN-RDO-DIV-LOCAL",
      administratorName: "Revenue Divisional Officer (RDO)",
      designation: "Sub-Divisional Magistrate & Administrative In-Charge",
      office: "Revenue Divisional Complex",
    },
    subDivision: {
      title: "Local Municipal Corporation / Town Panchayat Ward",
      level: "Tier 3 • Administrative Sub-Division & Civic Ward",
      code: "TN-CIVIC-WARD-LOCAL",
      ward: "Jurisdictional Municipal Ward",
      administratorName: "Municipal Commissioner / Tahsildar",
      designation: "Executive Authority, Local Civic Administration",
      office: "Taluk / Municipal Corporation Office",
    },
    actionCell: {
      title: "Public Works (PWD) & Municipal Maintenance Cell",
      administratorName: "Assistant Executive Engineer (AEE)",
      designation: "Highways & Civic Works Field Engineering Cell",
      email: "pwd.engineering.roads@municipal.gov.in",
    },
  };
}

interface JurisdictionFlowchartProps {
  isConfirmed: boolean;
  onConfirm: () => void;
  address?: string;
  lat?: number | null;
  lng?: number | null;
}

export const JurisdictionFlowchart: React.FC<JurisdictionFlowchartProps> = ({
  isConfirmed,
  onConfirm,
  address,
  lat,
  lng,
}) => {
  const [isExpanded, setIsExpanded] = useState(true);
  const data = resolveJurisdiction(address, lat ?? undefined, lng ?? undefined);

  return (
    <div className="mg-card p-5 text-slate-900 space-y-4">
      
      {/* Header Bar */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div className="flex items-start gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-700 flex items-center justify-center shrink-0 shadow-sm">
            <Layers className="w-4 h-4 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Administrative Jurisdiction Flow Chart
              </span>
              <span className="bg-emerald-50 text-emerald-800 border border-emerald-200 text-[9px] font-mono font-semibold px-2 py-0.5 rounded flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                Active Routing
              </span>
            </div>
            <p className="text-[11px] text-slate-600 font-medium mt-0.5">
              Target Area: <strong className="text-blue-800">{data.regionName}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-slate-600 hover:text-blue-700 hover:bg-blue-50 p-1.5 rounded-xl bg-white border border-slate-200 transition-colors"
          title={isExpanded ? "Collapse Hierarchy" : "Expand Hierarchy"}
        >
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Active Sector Summary Bar */}
      <div className="bg-blue-50/70 rounded-xl p-3 border border-blue-100 flex items-center justify-between text-[10px] font-mono">
        <span className="flex items-center gap-1.5 text-blue-900 font-semibold truncate">
          <MapPin className="w-3.5 h-3.5 text-blue-700 shrink-0" />
          <span className="truncate">{data.targetSector}</span>
        </span>
        {data.latitude && data.longitude && (
          <span className="text-slate-600 shrink-0 pl-2 tabular-nums">
            {data.latitude.toFixed(4)}° N, {data.longitude.toFixed(4)}° E
          </span>
        )}
      </div>

      {/* THE VISUAL FLOW CHART */}
      {isExpanded && (
        <div className="space-y-2 relative pt-1">
          
          {/* STEP 1: JURISDICTION (APEX) */}
          <div className="relative bg-slate-50/50 border border-slate-200 rounded-xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-blue-700 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  1
                </span>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-blue-700 block">
                    {data.jurisdiction.level}
                  </span>
                  <h4 className="text-xs font-bold uppercase tracking-tight text-slate-900">
                    {data.jurisdiction.title}
                  </h4>
                </div>
              </div>
              <span className="bg-blue-50 border border-blue-200 text-blue-800 text-[9px] font-mono px-2 py-0.5 rounded font-semibold shrink-0">
                CODE: {data.jurisdiction.code}
              </span>
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px]">
              <div>
                <span className="text-slate-500 block text-[9px] uppercase font-semibold">Administrator / Head:</span>
                <span className="text-slate-900 font-bold text-[10.5px] flex items-center gap-1 mt-0.5">
                  <UserCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  {data.jurisdiction.administratorName}
                </span>
                <span className="text-slate-600 text-[9.5px] block">
                  {data.jurisdiction.designation}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[9px] uppercase font-semibold">Headquarters Address:</span>
                <span className="text-slate-800 font-medium truncate block mt-0.5">
                  {data.jurisdiction.office}
                </span>
                <span className="text-slate-500 font-mono text-[9px]">
                  {data.jurisdiction.phone}
                </span>
              </div>
            </div>
          </div>

          {/* FLOW CONNECTOR ARROW */}
          <div className="flex items-center justify-center">
            <div className="flex flex-col items-center">
              <div className="w-px h-2 bg-blue-300"></div>
              <div className="w-5 h-5 rounded-full bg-blue-50 border border-blue-300 flex items-center justify-center text-blue-700">
                <ArrowDown className="w-3 h-3" />
              </div>
              <div className="w-px h-2 bg-blue-300"></div>
            </div>
          </div>

          {/* STEP 2: DIVISION */}
          <div className="relative bg-slate-50/50 border border-slate-200 rounded-xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-blue-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  2
                </span>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-blue-700 block">
                    {data.division.level}
                  </span>
                  <h4 className="text-xs font-bold uppercase tracking-tight text-slate-900">
                    {data.division.title}
                  </h4>
                </div>
              </div>
              <span className="bg-blue-50 border border-blue-200 text-blue-800 text-[9px] font-mono px-2 py-0.5 rounded font-semibold shrink-0">
                CODE: {data.division.code}
              </span>
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px]">
              <div>
                <span className="text-slate-500 block text-[9px] uppercase font-semibold">Division Administrator:</span>
                <span className="text-slate-900 font-bold text-[10.5px] flex items-center gap-1 mt-0.5">
                  <UserCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  {data.division.administratorName}
                </span>
                <span className="text-slate-600 text-[9.5px] block">
                  {data.division.designation}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[9px] uppercase font-semibold">Jurisdiction Scope:</span>
                <span className="text-slate-800 font-medium block truncate mt-0.5">
                  {data.division.office}
                </span>
              </div>
            </div>
          </div>

          {/* FLOW CONNECTOR ARROW */}
          <div className="flex items-center justify-center">
            <div className="flex flex-col items-center">
              <div className="w-px h-2 bg-blue-300"></div>
              <div className="w-5 h-5 rounded-full bg-blue-50 border border-blue-300 flex items-center justify-center text-blue-700">
                <ArrowDown className="w-3 h-3" />
              </div>
              <div className="w-px h-2 bg-blue-300"></div>
            </div>
          </div>

          {/* STEP 3: SUB-DIVISION & WARD */}
          <div className="relative bg-slate-50/50 border border-slate-200 rounded-xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  3
                </span>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-blue-700 block">
                    {data.subDivision.level}
                  </span>
                  <h4 className="text-xs font-bold uppercase tracking-tight text-slate-900">
                    {data.subDivision.title}
                  </h4>
                </div>
              </div>
              <span className="bg-blue-50 border border-blue-200 text-blue-800 text-[9px] font-mono px-2 py-0.5 rounded font-semibold shrink-0">
                {data.subDivision.ward}
              </span>
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px]">
              <div>
                <span className="text-slate-500 block text-[9px] uppercase font-semibold">Local Ward In-Charge:</span>
                <span className="text-slate-900 font-bold text-[10.5px] flex items-center gap-1 mt-0.5">
                  <UserCheck className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                  {data.subDivision.administratorName}
                </span>
                <span className="text-slate-600 text-[9.5px] block">
                  {data.subDivision.designation}
                </span>
              </div>
              <div>
                <span className="text-slate-500 block text-[9px] uppercase font-semibold">Office Address:</span>
                <span className="text-slate-800 font-medium block truncate mt-0.5">
                  {data.subDivision.office}
                </span>
              </div>
            </div>
          </div>

          {/* FLOW CONNECTOR ARROW */}
          <div className="flex items-center justify-center">
            <div className="flex flex-col items-center">
              <div className="w-px h-2 bg-blue-300"></div>
              <div className="w-5 h-5 rounded-full bg-blue-50 border border-blue-300 flex items-center justify-center text-blue-700">
                <ArrowDown className="w-3 h-3" />
              </div>
              <div className="w-px h-2 bg-blue-300"></div>
            </div>
          </div>

          {/* STEP 4: ACTION DISPATCH CELL */}
          <div className="relative bg-blue-50/60 border border-blue-200 rounded-xl p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-lg bg-blue-900 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                  4
                </span>
                <div>
                  <span className="text-[9px] font-bold uppercase tracking-wider text-blue-800 block">
                    Direct Field Action Cell (Municipal / PWD Dispatch)
                  </span>
                  <h4 className="text-xs font-bold uppercase tracking-tight text-slate-900">
                    {data.actionCell.title}
                  </h4>
                </div>
              </div>
              <span className="bg-white border border-blue-300 text-blue-800 text-[9px] font-mono px-2 py-0.5 rounded font-semibold shrink-0">
                ACTIVE DISPATCH
              </span>
            </div>

            <div className="mt-2.5 pt-2.5 border-t border-blue-200/70 flex flex-wrap items-center justify-between gap-2 text-[10px]">
              <div>
                <span className="text-slate-600 block text-[9px] uppercase font-semibold">Field Engineer In-Charge:</span>
                <span className="text-slate-900 font-bold">{data.actionCell.administratorName} ({data.actionCell.designation})</span>
              </div>
              <span className="text-blue-700 font-mono text-[9.5px] truncate">{data.actionCell.email}</span>
            </div>
          </div>

        </div>
      )}

      {/* USER CONFIRMATION BUTTON */}
      <div className="pt-3 border-t border-slate-100">
        <button
          type="button"
          onClick={onConfirm}
          className={`w-full py-3 px-4 rounded-xl font-bold text-xs uppercase tracking-wider transition-all shadow-sm flex items-center justify-center gap-2 ${
            isConfirmed
              ? 'bg-emerald-700 hover:bg-emerald-800 text-white border border-emerald-700'
              : 'bg-blue-700 hover:bg-blue-800 text-white border border-blue-700'
          }`}
        >
          {isConfirmed ? (
            <>
              <CheckCircle className="w-4 h-4 text-white" />
              <span>✓ Jurisdiction Confirmed &bull; Ready to Submit</span>
            </>
          ) : (
            <>
              <Award className="w-4 h-4 text-white" />
              <span>Confirm Administrative Hierarchy for Local Jurisdiction</span>
            </>
          )}
        </button>

        {isConfirmed && (
          <div className="mt-2.5 p-3 bg-emerald-50 border border-emerald-200/80 rounded-xl text-center">
            <p className="text-[10px] font-mono text-emerald-800 font-semibold">
              ✓ Hierarchy locked: {data.jurisdiction.title} &rarr; {data.division.title} &rarr; {data.subDivision.title}
            </p>
          </div>
        )}
      </div>

    </div>
  );
};
