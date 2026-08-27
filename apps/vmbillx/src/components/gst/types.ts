export interface EInvoiceBasic {
  docType: string;
  docNumber: string;
  docDate: string;
  supplyType: string;
  reverseCharge: boolean;
  igstOnIntra: boolean;
}

export interface EInvoiceBuyer {
  gstin: string;
  name: string;
  address: string;
  loc: string;
  pincode: string;
  stateCode: string;
  pos: string;
}

export interface EInvoiceItem {
  id: string;
  name: string;
  hsn: string;
  qty: number;
  unit: string;
  price: number;
  taxRate: number;
}

export interface EInvoiceTransport {
  isEWayBillEnabled: boolean;
  transporterId: string;
  transporterName: string;
  transporterMode: string;
  distance: number;
  vehicleNo: string;
  vehicleType: string;
}

export interface EInvoiceExport {
  lutAvailable: boolean;
  portCode: string;
  shippingBillNo: string;
  shippingBillDate: string;
  countryCode: string;
}

export interface EInvoiceFormState {
  basic: EInvoiceBasic;
  buyer: EInvoiceBuyer;
  items: EInvoiceItem[];
  dispatch: Partial<EInvoiceBuyer> & { enabled: boolean };
  shipping: Partial<EInvoiceBuyer> & { enabled: boolean };
  transport: EInvoiceTransport;
  export: EInvoiceExport;
}
