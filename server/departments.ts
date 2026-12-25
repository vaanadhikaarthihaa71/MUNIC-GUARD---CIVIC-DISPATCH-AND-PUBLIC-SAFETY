export interface DepartmentInfo {
  name: string;
  code: string;
  email: string;
  designation: string;
  jurisdiction: string;
}

export const CITY_REPAIR_CATEGORIES = [
  'Road/Pavement',
  'Sewage/Drainage',
  'Street Lamp',
  'Water Tank'
] as const;

export const PUBLIC_SAFETY_CATEGORIES = [
  'Violent Action',
  'Theft/Robbery',
  'Vandalism',
  'Suspicious Activity'
] as const;

export const ALL_SUPPORTED_CATEGORIES = [
  ...CITY_REPAIR_CATEGORIES,
  ...PUBLIC_SAFETY_CATEGORIES,
  'Other Concern'
] as const;

export type SupportedCategory = (typeof ALL_SUPPORTED_CATEGORIES)[number];

/**
 * Single source of truth mapping every City Repair and Public Safety category
 * to its designated department and officer email.
 */
export const getDepartmentForCategory = (category: string, mode?: string): DepartmentInfo => {
  const isSecurityCategory = (PUBLIC_SAFETY_CATEGORIES as readonly string[]).includes(category);
  if (mode === 'Public Safety' || isSecurityCategory) {
    switch (category) {
      case 'Violent Action':
        return {
          name: 'Law Enforcement & Police Dispatch Bureau',
          code: 'POLICE_DISPATCH',
          email: 'police-dispatch@city.gov.in',
          designation: 'Station House Officer / City Crime Control Room',
          jurisdiction: 'Violent Incidents, Physical Altercations, Immediate Law & Order'
        };
      case 'Theft/Robbery':
        return {
          name: 'Law Enforcement & Police Dispatch Bureau',
          code: 'POLICE_DISPATCH',
          email: 'police-dispatch@city.gov.in',
          designation: 'Station House Officer / Crime Investigation Cell',
          jurisdiction: 'Theft, Robbery, Burglary, Property Crime Evidence'
        };
      case 'Vandalism':
        return {
          name: 'Law Enforcement & Police Dispatch Bureau',
          code: 'POLICE_DISPATCH',
          email: 'police-dispatch@city.gov.in',
          designation: 'Station House Officer / Municipal Property Protection Wing',
          jurisdiction: 'Vandalism, Public Property Damage, Graffiti & Defacement'
        };
      case 'Suspicious Activity':
        return {
          name: 'Law Enforcement & Police Dispatch Bureau',
          code: 'POLICE_DISPATCH',
          email: 'police-dispatch@city.gov.in',
          designation: 'Station House Officer / Public Safety Monitoring Desk',
          jurisdiction: 'Suspicious Activity, Trespassing, Safety Threats & Surveillance'
        };
      default:
        return {
          name: 'Law Enforcement & Police Dispatch Bureau',
          code: 'POLICE_DISPATCH',
          email: 'police-dispatch@city.gov.in',
          designation: 'Station House Officer / City Crime Control Room',
          jurisdiction: 'Public Safety, CCTV Evidence, Law & Order'
        };
    }
  }

  switch (category) {
    case 'Sewage/Drainage':
      return {
        name: 'Municipal Sewerage Department / Local Body',
        code: 'SEWERAGE_LOCAL_BODY',
        email: 'sewerage.sanitation@municipal.gov.in',
        designation: 'Chief Sanitation & Sewerage Officer, Local Body',
        jurisdiction: 'Sewage Overflows, Blocked Drainage, Wastewater Sanitation'
      };

    case 'Water Tank':
      return {
        name: 'TWAD Board & Municipal Water Works Authority',
        code: 'WATER_WORKS_TWAD',
        email: 'waterworks-twad@city.gov.in',
        designation: 'Superintending Engineer, Municipal Water Supply & Reservoirs',
        jurisdiction: 'Overhead Water Tanks, Public Sump Infrastructure, Trunk Water Mains'
      };

    case 'Street Lamp':
      return {
        name: 'Municipal Corporation / Panchayat / Electricity Authority',
        code: 'ELECTRICITY_PANCHAYAT',
        email: 'electricity.panchayat@municipal.gov.in',
        designation: 'Assistant Electrical Inspector & Public Lighting Officer',
        jurisdiction: 'Streetlights, Inoperative Luminaires, Public Grid Illumination'
      };

    case 'Road/Pavement':
      return {
        name: 'PWD / Municipal Engineering Department',
        code: 'PWD_ENGINEERING',
        email: 'pwd.engineering.roads@municipal.gov.in',
        designation: 'Executive Engineer (PWD & Municipal Engineering)',
        jurisdiction: 'Potholes, Damaged Roads, Asphalt Resurfacing, Footpaths'
      };

    default:
      return {
        name: 'Municipal Corporation Public Grievance Cell',
        code: 'MUNICIPAL_GENERAL',
        email: 'municipal-office@city.gov.in',
        designation: 'Municipal Commissioner / Grievance Redressal Officer',
        jurisdiction: 'General Civic Amenities & Urban Infrastructure'
      };
  }
};

/**
 * Concise, category-specific visual inspection criteria used for AI verification.
 * Accepts genuine real-world variations while rejecting unrelated items and
 * flagging genuinely blurry/unreadable photos as UNCLEAR instead of false mismatches.
 */
export const CATEGORY_VISUAL_CRITERIA: Record<string, string> = {
  'Road/Pavement':
    'Public road, street, highway, lane, sidewalk, footpath, or pavement showing damage or hazard (e.g., potholes, cracked/peeling asphalt, sinkhole, broken tarmac, displaced pavers, crater, damaged speed breaker, curb damage, or road excavation). Accepts day/night, wet/dry, close-up or wide shots.',
  'Sewage/Drainage':
    'Public sewage, drainage, gutter, stormwater drain, manhole, open channel, or culvert issue (e.g., overflowing manhole, blocked/clogged drain, stagnant dark wastewater or sewage pooling on street, broken drain cover, leaking sewer pipe). Accepts wet/dry debris-choked or actively overflowing drains.',
  'Street Lamp':
    'Public street lighting or outdoor electrical lighting fixture (e.g., lamp post, street light pole, unlit/dark street lamp at night, broken/shattered luminaire head, tilted/fallen lamp pole, dangling/exposed street lamp wire, flickering or damaged LED street fixture). Accepts daytime structural damage or nighttime outage views.',
  'Water Tank':
    'Public/community water supply infrastructure (e.g., overhead concrete or plastic water tank, municipal water reservoir, public sump, street standpipe/tap, leaking/burst water distribution pipe, tank structural crack/overflow, rusty/unclean public tank). NOT a personal drinking bottle, glass, cup, or household flask.',
  'Violent Action':
    'Evidence relevant to a violent incident or physical altercation in a public or semi-public space (e.g., physical fight/assault, weapon threat, injury/medical aftermath, overturned/broken scene from violence, aggressive mob/clash, CCTV/dashcam frame showing altercation).',
  'Theft/Robbery':
    'Evidence relevant to theft, robbery, burglary, or snatching (e.g., forced entry, broken lock/latch/shutter/window, ransacked area, missing asset/open empty safe or meter box, suspect tampering/grabbing property, CCTV/phone frame capturing theft or its aftermath).',
  'Vandalism':
    'Intentional damage or defacement to public or private property (e.g., graffiti/spray paint, smashed windows/bus shelter/signs, broken benches/fences/statues, defaced walls, damaged public utilities or vehicles, burned/trashed structures).',
  'Suspicious Activity':
    'Evidence of potentially suspicious or unsafe activity/situation in a public or restricted area (e.g., unattended bag/package, loitering/trespassing near restricted area or late-night gate, obscured/tampered CCTV or lock, unauthorized entry attempt, unusual vehicle/person monitoring premises, hazardously placed object).',
  'Other Concern':
    'Any genuine municipal infrastructure issue, public sanitation/waste problem, civic hazard, or public safety concern in a real-world public or shared environment. Not a selfie, unrelated household item, meme, or blank screen.'
};
