export const monthOrder = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export type LaunchMonth = (typeof monthOrder)[number];
export type ProductStatus = 'LIVE' | 'PLANNED';
export type ProductCta = 'OPEN_APP' | 'NOTIFY_ME';

export type VmProduct = {
  key: string;
  name: string;
  category: string;
  description: string;
  launchMonth: LaunchMonth;
  launchYear: number;
  status: ProductStatus;
  cta: ProductCta;
  subdomain: string;
};

export const domainBase = process.env.NEXT_PUBLIC_DOMAIN_BASE || 'vmonehub.com';

export const vmProducts: VmProduct[] = [
  {
    key: 'vmbillx',
    name: 'VM BillX',
    category: 'GST Billing',
    description: 'GST billing for growing businesses with invoice generation in 8 seconds.',
    launchMonth: 'February',
    launchYear: 2026,
    status: 'LIVE',
    cta: 'OPEN_APP',
    subdomain: 'billx',
  },
  {
    key: 'vmtaskx',
    name: 'VM TaskX',
    category: 'Task Management',
    description: 'Task planning, assignment, and team execution workflows.',
    launchMonth: 'March',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'taskx',
  },
  {
    key: 'vmfleetx',
    name: 'VM FleetX',
    category: 'Transportation Tracking',
    description: 'Fleet movement visibility and transportation operations control.',
    launchMonth: 'April',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'fleetx',
  },
  {
    key: 'vmmatrix',
    name: 'VM MatriX',
    category: 'Matrimony + Event Management',
    description: 'Complete matrimony suite with event management workflows.',
    launchMonth: 'May',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'matrix',
  },
  {
    key: 'vminventoryx',
    name: 'VM InventoryX',
    category: 'Material Management',
    description: 'Material tracking, stock visibility, and procurement controls.',
    launchMonth: 'June',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'inventoryx',
  },
  {
    key: 'vmcabx',
    name: 'VM CabX',
    category: 'Travels Booking',
    description: 'Cab and travel booking platform for operators and customers.',
    launchMonth: 'July',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'cabx',
  },
  {
    key: 'vmcrmx',
    name: 'VM CrmX',
    category: 'Customer Relations Management',
    description: 'Customer pipeline, communication, and lifecycle management.',
    launchMonth: 'August',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'crmx',
  },
  {
    key: 'vmhrx',
    name: 'VM HrX',
    category: 'Payroll',
    description: 'Payroll processing and HR operations automation.',
    launchMonth: 'September',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'hrx',
  },
  {
    key: 'vmdeskx',
    name: 'VM DeskX',
    category: 'Ticketing Management',
    description: 'Service desk ticket lifecycle and support operations.',
    launchMonth: 'October',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'deskx',
  },
  {
    key: 'vmhealthx',
    name: 'VM HealthX',
    category: 'Clinic Appointment',
    description: 'Appointment scheduling and clinic workflow coordination.',
    launchMonth: 'November',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'healthx',
  },
  {
    key: 'vmsplitx',
    name: 'VM SplitX',
    category: 'Splitwise',
    description: 'Shared expense and settlement tracking for teams and groups.',
    launchMonth: 'December',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'splitx',
  },
  {
    key: 'vmaibotx',
    name: 'VM AI-BotX',
    category: 'AI Chatbot for Websites and Apps',
    description: 'AI chatbot automation for websites and app support flows.',
    launchMonth: 'December',
    launchYear: 2026,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'aibotx',
  },
  {
    key: 'vmrealityx',
    name: 'VM RealityX',
    category: 'Property Listing + Brokerage',
    description: 'Property discovery and brokerage workflow platform.',
    launchMonth: 'January',
    launchYear: 2027,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'realityx',
  },
  {
    key: 'vmtrackx',
    name: 'VM TrackX',
    category: 'GPS Tracking for Sales and Delivery',
    description: 'GPS operations visibility for sales and delivery teams.',
    launchMonth: 'February',
    launchYear: 2027,
    status: 'PLANNED',
    cta: 'NOTIFY_ME',
    subdomain: 'trackx',
  },
];

export function launchLabel(product: VmProduct): string {
  return `${product.launchMonth} ${product.launchYear}`;
}

export function productUrl(subdomain: string): string {
  return `https://${subdomain}.${domainBase}`;
}

export function rootUrl(path = ''): string {
  const normalizedPath = path.startsWith('/') || path.length === 0 ? path : `/${path}`;
  return `https://www.${domainBase}${normalizedPath}`;
}

export function sortByLaunch(products: VmProduct[]): VmProduct[] {
  return [...products].sort((a, b) => {
    if (a.launchYear !== b.launchYear) {
      return a.launchYear - b.launchYear;
    }

    return monthOrder.indexOf(a.launchMonth) - monthOrder.indexOf(b.launchMonth);
  });
}

export function statusLabel(status: ProductStatus): string {
  return status === 'LIVE' ? 'Live' : 'Planned';
}

export function statusClass(status: ProductStatus): string {
  return status === 'LIVE' ? 'status-live' : 'status-planned';
}
