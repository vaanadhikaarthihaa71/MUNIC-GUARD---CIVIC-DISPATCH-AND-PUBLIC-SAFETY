/**
 * Munic Guard Private Telephony & Softphone Dialing Utility
 * Exclusively designed for the Munic Guard Application.
 * No external third-party municipal corporation links.
 */

export interface MunicGuardExtension {
  extension: string;
  code: string;
  departmentName: string;
  category: string;
  description: string;
  icon: string;
  priority: 'CRITICAL' | 'HIGH' | 'STANDARD';
  directTollFree: string;
}

export const MUNIC_GUARD_PRIVATE_TRUNK = '18006864248'; // 1800-MUNIC-GD
export const MUNIC_GUARD_DISPLAY_TRUNK = '1800-686-4248 (1800-MUNIC-GD)';
export const MUNIC_GUARD_USSD_CODE = '*MG-100#';

export const MUNIC_GUARD_PRIVATE_EXTENSIONS: MunicGuardExtension[] = [
  {
    extension: '100',
    code: '*MG-100#',
    departmentName: 'Munic Guard Central Civic Desk',
    category: 'Central Control & General Inquiries',
    description: 'Proprietary central dispatch line for all general municipal civic grievances and statutory escalations.',
    icon: '🏛️',
    priority: 'STANDARD',
    directTollFree: '18006864248',
  },
  {
    extension: '101',
    code: '*MG-101#',
    departmentName: 'Road Works & Potholes Fast-Track Squad',
    category: 'City Road & Asphalt Repair',
    description: 'Direct dispatch to road engineering teams for deep craters, asphalt cave-ins, and dangerous road obstructions.',
    icon: '🛣️',
    priority: 'HIGH',
    directTollFree: '18006864248',
  },
  {
    extension: '102',
    code: '*MG-102#',
    departmentName: 'Sanitation, Solid Waste & Sewage Action Cell',
    category: 'Sanitation & Drainage',
    description: 'Immediate team deployment for overflowing gutters, uncollected garbage piles, and public health hazards.',
    icon: '🌊',
    priority: 'HIGH',
    directTollFree: '18006864248',
  },
  {
    extension: '103',
    code: '*MG-103#',
    departmentName: 'Streetlighting & Electrical Grid Fault Desk',
    category: 'Lighting & Power',
    description: 'Emergency response for broken lampposts, dark accident-prone corridors, and dangling power cables.',
    icon: '💡',
    priority: 'HIGH',
    directTollFree: '18006864248',
  },
  {
    extension: '104',
    code: '*MG-104#',
    departmentName: 'Drinking Water Supply & Pipe Burst Control',
    category: 'Clean Water & Pipelines',
    description: 'Direct line to water engineers for burst mains, contaminated drinking water, and dry community taps.',
    icon: '🚰',
    priority: 'CRITICAL',
    directTollFree: '18006864248',
  },
  {
    extension: '105',
    code: '*MG-105#',
    departmentName: 'Women & Public Safety Patrol Dispatch',
    category: 'Public Safety & Surveillance',
    description: 'Rapid connection to night patrol units, dark stretch escorts, and suspicious activity monitors.',
    icon: '🛡️',
    priority: 'CRITICAL',
    directTollFree: '18006864248',
  },
  {
    extension: '999',
    code: '*MG-999#',
    departmentName: '24x7 Munic Guard Emergency Flying Squad',
    category: 'Emergency Rapid Response',
    description: 'Immediate multi-disciplinary response team for life-threatening civic collapse, structural hazard, or fire hazard.',
    icon: '🚨',
    priority: 'CRITICAL',
    directTollFree: '18006864248',
  },
];

export const sanitizePhoneNumber = (raw: string): string => {
  return raw.replace(/[^0-9+*#]/g, '');
};

export interface DialResult {
  success: boolean;
  cleanedNumber: string;
  copiedToClipboard: boolean;
  message: string;
}

/**
 * Triggers phone dialing for Munic Guard Private Line on Android/iOS devices with multi-layer fallback:
 * 1. Copies the private line to clipboard.
 * 2. Vibrates device for physical feedback.
 * 3. Dispatches `tel:` intent escape via top-level anchor.
 */
export const launchAndroidDialer = (rawNumber: string = MUNIC_GUARD_PRIVATE_TRUNK): DialResult => {
  const cleaned = sanitizePhoneNumber(rawNumber) || MUNIC_GUARD_PRIVATE_TRUNK;
  let copied = false;

  // 1. Copy to clipboard
  try {
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(cleaned);
      copied = true;
    }
  } catch (err) {
    console.warn('Clipboard write failed:', err);
  }

  // 2. Haptic feedback on Android
  try {
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      navigator.vibrate([60, 40, 60]);
    }
  } catch (e) {}

  // 3. Trigger Android native dialer intent
  try {
    const telUri = `tel:${cleaned}`;
    const link = document.createElement('a');
    link.href = telUri;
    link.setAttribute('target', '_top');
    link.setAttribute('rel', 'noopener noreferrer');
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    setTimeout(() => {
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
    }, 500);

    // Fallback: window.location
    setTimeout(() => {
      try {
        window.location.href = telUri;
      } catch (e) {
        console.warn('window.location tel navigation failed', e);
      }
    }, 150);

    return {
      success: true,
      cleanedNumber: cleaned,
      copiedToClipboard: copied,
      message: `Connecting to Munic Guard Private Line (${cleaned}). Number copied to clipboard!`,
    };
  } catch (err) {
    return {
      success: false,
      cleanedNumber: cleaned,
      copiedToClipboard: copied,
      message: `Munic Guard Line ${cleaned} copied to clipboard! Paste into your phone dialpad.`,
    };
  }
};
