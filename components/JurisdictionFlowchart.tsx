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
    <div className="bg-slate-900 border-2 border-indigo-500/50 rounded-3xl p-4 sm:p-5 shadow-2xl text-white space-y-4 animate-in fade-in zoom-in-95 duration-300">
      
      {/* Header Bar */}
      <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
        <div className="flex items-start gap-2.5">
          <div className="w-10 h-10 rounded-2xl bg-indigo-600 flex items-center justify-center shrink-0 shadow-lg shadow-indigo-500/30">
            <Layers className="w-5 h-5 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[10.5px] font-black uppercase tracking-wider text-white">
                Administrative Jurisdiction Flow Chart
              </span>
              <span className="bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[7.5px] font-mono font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                Active Routing
              </span>
            </div>
            <p className="text-[9px] text-slate-300 font-medium mt-0.5">
              Target Area: <strong className="text-amber-300">{data.regionName}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="text-slate-400 hover:text-white p-1.5 rounded-xl bg-slate-800 border border-slate-700 transition-colors"
          title={isExpanded ? "Collapse Hierarchy" : "Expand Hierarchy"}
        >
          {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>
      </div>

      {/* Active Sector Summary Bar */}
      <div className="bg-slate-800/80 rounded-2xl p-2.5 border border-slate-700/80 flex items-center justify-between text-[8.5px] font-mono">
        <span className="flex items-center gap-1.5 text-amber-300 font-bold truncate">
          <MapPin className="w-3.5 h-3.5 text-amber-400 shrink-0" />
          <span className="truncate">{data.targetSector}</span>
        </span>
        {data.latitude && data.longitude && (
          <span className="text-slate-400 shrink-0 pl-2">
            {data.latitude.toFixed(4)}° N, {data.longitude.toFixed(4)}° E
          </span>
        )}
      </div>

      {/* THE VISUAL FLOW CHART */}
      {isExpanded && (
        <div className="space-y-3 relative pt-1">
          
          {/* STEP 1: JURISDICTION (APEX) */}
          <div className="relative bg-gradient-to-r from-slate-900 to-indigo-950/70 border border-indigo-500/40 rounded-2xl p-3.5 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-indigo-500 text-white text-[10px] font-black flex items-center justify-center shadow">
                  1
                </span>
                <div>
                  <span className="text-[7.5px] font-black uppercase tracking-widest text-indigo-300 block">
                    {data.jurisdiction.level}
                  </span>
                  <h4 className="text-xs font-black italic uppercase tracking-tight text-white">
                    {data.jurisdiction.title}
                  </h4>
                </div>
              </div>
              <span className="bg-indigo-950 border border-indigo-700 text-indigo-200 text-[7px] font-mono px-2 py-0.5 rounded font-bold">
                CODE: {data.jurisdiction.code}
              </span>
            </div>

            <div className="mt-2.5 pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[8.5px]">
              <div>
                <span className="text-slate-400 block text-[7.5px] uppercase font-bold">Administrator / Head:</span>
                <span className="text-amber-300 font-black text-[9.5px] flex items-center gap-1">
                  <UserCheck className="w-3 h-3 text-emerald-400" />
                  {data.jurisdiction.administratorName}
                </span>
                <span className="text-slate-300 text-[8px] font-medium block">
                  {data.jurisdiction.designation}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[7.5px] uppercase font-bold">Headquarters Address:</span>
                <span className="text-slate-200 font-medium truncate block">
                  {data.jurisdiction.office}
                </span>
                <span className="text-slate-400 font-mono text-[7.5px]">
                  {data.jurisdiction.phone}
                </span>
              </div>
            </div>
          </div>

          {/* FLOW CONNECTOR ARROW */}
          <div className="flex items-center justify-center">
            <div className="flex flex-col items-center">
              <div className="w-0.5 h-3 bg-gradient-to-b from-indigo-500 to-purple-500"></div>
              <div className="w-5 h-5 rounded-full bg-slate-800 border border-purple-500 flex items-center justify-center text-purple-300 shadow">
                <ArrowDown className="w-3 h-3" />
              </div>
              <div className="w-0.5 h-2 bg-gradient-to-b from-purple-500 to-teal-500"></div>
            </div>
          </div>

          {/* STEP 2: DIVISION */}
          <div className="relative bg-gradient-to-r from-slate-900 to-purple-950/70 border border-purple-500/40 rounded-2xl p-3.5 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-purple-500 text-white text-[10px] font-black flex items-center justify-center shadow">
                  2
                </span>
                <div>
                  <span className="text-[7.5px] font-black uppercase tracking-widest text-purple-300 block">
                    {data.division.level}
                  </span>
                  <h4 className="text-xs font-black italic uppercase tracking-tight text-white">
                    {data.division.title}
                  </h4>
                </div>
              </div>
              <span className="bg-purple-950 border border-purple-700 text-purple-200 text-[7px] font-mono px-2 py-0.5 rounded font-bold">
                CODE: {data.division.code}
              </span>
            </div>

            <div className="mt-2.5 pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[8.5px]">
              <div>
                <span className="text-slate-400 block text-[7.5px] uppercase font-bold">Division Administrator:</span>
                <span className="text-purple-200 font-black text-[9.5px] flex items-center gap-1">
                  <UserCheck className="w-3 h-3 text-purple-400" />
                  {data.division.administratorName}
                </span>
                <span className="text-slate-300 text-[8px] font-medium block">
                  {data.division.designation}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[7.5px] uppercase font-bold">Jurisdiction Scope:</span>
                <span className="text-slate-200 font-medium block truncate">
                  {data.division.office}
                </span>
              </div>
            </div>
          </div>

          {/* FLOW CONNECTOR ARROW */}
          <div className="flex items-center justify-center">
            <div className="flex flex-col items-center">
              <div className="w-0.5 h-3 bg-gradient-to-b from-purple-500 to-teal-500"></div>
              <div className="w-5 h-5 rounded-full bg-slate-800 border border-teal-500 flex items-center justify-center text-teal-300 shadow">
                <ArrowDown className="w-3 h-3" />
              </div>
              <div className="w-0.5 h-2 bg-gradient-to-b from-teal-500 to-emerald-500"></div>
            </div>
          </div>

          {/* STEP 3: SUB-DIVISION & WARD */}
          <div className="relative bg-gradient-to-r from-slate-900 to-teal-950/70 border border-teal-500/40 rounded-2xl p-3.5 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-teal-500 text-white text-[10px] font-black flex items-center justify-center shadow">
                  3
                </span>
                <div>
                  <span className="text-[7.5px] font-black uppercase tracking-widest text-teal-300 block">
                    {data.subDivision.level}
                  </span>
                  <h4 className="text-xs font-black italic uppercase tracking-tight text-white">
                    {data.subDivision.title}
                  </h4>
                </div>
              </div>
              <span className="bg-teal-950 border border-teal-700 text-teal-200 text-[7px] font-mono px-2 py-0.5 rounded font-bold">
                {data.subDivision.ward}
              </span>
            </div>

            <div className="mt-2.5 pt-2 border-t border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[8.5px]">
              <div>
                <span className="text-slate-400 block text-[7.5px] uppercase font-bold">Local Ward In-Charge:</span>
                <span className="text-teal-200 font-black text-[9.5px] flex items-center gap-1">
                  <UserCheck className="w-3 h-3 text-teal-400" />
                  {data.subDivision.administratorName}
                </span>
                <span className="text-slate-300 text-[8px] font-medium block">
                  {data.subDivision.designation}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[7.5px] uppercase font-bold">Office Address:</span>
                <span className="text-slate-200 font-medium block truncate">
                  {data.subDivision.office}
                </span>
              </div>
            </div>
          </div>

          {/* FLOW CONNECTOR ARROW */}
          <div className="flex items-center justify-center">
            <div className="flex flex-col items-center">
              <div className="w-0.5 h-3 bg-gradient-to-b from-teal-500 to-amber-500"></div>
              <div className="w-5 h-5 rounded-full bg-slate-800 border border-amber-500 flex items-center justify-center text-amber-300 shadow">
                <ArrowDown className="w-3 h-3" />
              </div>
              <div className="w-0.5 h-2 bg-gradient-to-b from-amber-500 to-emerald-500"></div>
            </div>
          </div>

          {/* STEP 4: ACTION DISPATCH CELL */}
          <div className="relative bg-gradient-to-r from-slate-900 to-amber-950/70 border border-amber-500/40 rounded-2xl p-3.5 shadow-lg">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-6 h-6 rounded-full bg-amber-500 text-slate-950 text-[10px] font-black flex items-center justify-center shadow">
                  4
                </span>
                <div>
                  <span className="text-[7.5px] font-black uppercase tracking-widest text-amber-300 block">
                    Direct Field Action Cell (Municipal / PWD Dispatch)
                  </span>
                  <h4 className="text-xs font-black italic uppercase tracking-tight text-white">
                    {data.actionCell.title}
                  </h4>
                </div>
              </div>
              <span className="bg-amber-950 border border-amber-600 text-amber-300 text-[7px] font-mono px-2 py-0.5 rounded font-bold">
                ACTIVE DISPATCH
              </span>
            </div>

            <div className="mt-2.5 pt-2 border-t border-slate-800 flex items-center justify-between gap-2 text-[8.5px]">
              <div>
                <span className="text-slate-400 block text-[7.5px] uppercase font-bold">Field Engineer In-Charge:</span>
                <span className="text-amber-200 font-bold">{data.actionCell.administratorName} ({data.actionCell.designation})</span>
              </div>
              <span className="text-slate-400 font-mono text-[7.5px] truncate">{data.actionCell.email}</span>
            </div>
          </div>

        </div>
      )}

      {/* USER CONFIRMATION BUTTON */}
      <div className="pt-2 border-t border-slate-800">
        <button
          type="button"
          onClick={onConfirm}
          className={`w-full py-3 px-4 rounded-2xl font-black text-[10.5px] uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg active:scale-95 ${
            isConfirmed
              ? 'bg-emerald-600 text-white shadow-emerald-600/30 border border-emerald-400'
              : 'bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white shadow-indigo-600/30 border border-indigo-400 animate-pulse'
          }`}
        >
          {isConfirmed ? (
            <>
              <CheckCircle className="w-4 h-4 text-white" />
              <span>✓ Jurisdiction Confirmed &bull; Ready to Submit</span>
            </>
          ) : (
            <>
              <Award className="w-4 h-4 text-amber-300" />
              <span>Confirm Administrative Hierarchy for Local Jurisdiction</span>
            </>
          )}
        </button>

        {isConfirmed && (
          <div className="mt-2 p-2 bg-emerald-950/60 border border-emerald-500/40 rounded-xl text-center">
            <p className="text-[8px] font-mono text-emerald-300 font-bold">
              ✓ Hierarchy locked: {data.jurisdiction.title} &rarr; {data.division.title} &rarr; {data.subDivision.title}
            </p>
          </div>
        )}
      </div>

    </div>
  );
};
