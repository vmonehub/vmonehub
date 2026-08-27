// Shared types for the billing flow
export type DiscountType = 'NONE' | 'PERCENT' | 'AMOUNT';
export type DiscountSource = 'none' | 'customer' | 'inventory' | 'manual';
export type BillingTaxMode = 'GST' | 'NON_GST';
export type NonGstSubMode = 'WITH_CUSTOMER' | 'WITHOUT_CUSTOMER';

export interface Product {
    id: string | number;
    name: string;
    description?: string;
    price: number;
    stock: number;
    initialQty?: number;
    sku?: string;
    hsn: string;
    unit: string;
    taxRate?: number;
    isActive?: boolean;
    defaultDiscountType?: DiscountType;
    defaultDiscountValue?: number;
}

export interface CartItem extends Product {
    qty: number;
    gstRate: number; // Fetched from HSN Master when added to cart
    itemDiscountType: DiscountType;
    itemDiscountValue: number;
    itemDiscountSource?: DiscountSource;
}

export interface Customer {
    id?: string;
    name: string;
    phone?: string;
    email?: string;
    gstin?: string;
    stateCode?: string;
    stateName?: string;
    placeOfSupply?: string;
    registrationType?: string;
    billingAddress?: string;
    billingCity?: string;
    billingPinCode?: string;
    shippingAddress?: string;
    shippingCity?: string;
    shippingPinCode?: string;
    sameAsBilling?: boolean;
    isWalkin?: boolean;
    requirePhoneForBill?: boolean;
    // Transport & Order Details
    poNumber?: string;
    poDate?: string;
    vehicleNumber?: string;
    transportMode?: string;
    placeOfDelivery?: string;
    defaultBillDiscountType?: DiscountType;
    defaultBillDiscountValue?: number;
    creditLimit?: number;
    totalOutstanding?: number;
    totalCreditBalance?: number;
    ledgerAdvanceBalance?: number;
    totalUsableCredits?: number;
    totalAvailableCredit?: number;
    paymentDays?: number | null;
}

export type PaymentMethod = 'Bank Transfer' | 'UPI/QR' | 'Cash' | 'Card' | 'Due' | 'Partial';
export type BillingType =
    | 'Invoice'
    | 'Quotation'
    | 'Proforma Invoice'
    | 'Delivery Challan';
export type TransportMode = 'Road' | 'Rail' | 'Air' | 'Ship';

export interface TransportDetails {
    poNumber: string;
    poDate?: string;
    vehicleNumber: string;
    placeOfSupply: string;
    transportMode: string;
    placeOfDelivery?: string;
}

export interface BillingTotals {
    grossTotal: number;
    subtotal: number;
    taxableAmount: number;
    discountPercent: number;
    discountAmount: number;
    itemDiscountAmount: number;
    billDiscountType: DiscountType;
    billDiscountValue: number;
    billDiscountAmount: number;
    cgst: number;
    sgst: number;
    igst: number;
    totalTax: number;
    grandTotal: number;
    count: number;
    /** Whether mathematical round-off was applied to grandTotal */
    roundOff?: boolean;
}

export type BillingStep = 1 | 2 | 3;

export interface InvoiceAttachment {
    name: string;
    size: number;
    type?: string;
    lastModified?: number;
    url?: string;
}

export interface PoReference {
    poNumber: string;
    attachments: InvoiceAttachment[];
}

export interface BillingState {
    currentStep: BillingStep;
    customer: Customer;
    cart: CartItem[];
    paymentMode: string; // This is 'Cash', 'Due', 'Partial' - maybe we should consolidate
    paymentMethod: PaymentMethod;
    partialAmount: string;
    partialPaymentMode?: string; // Mode for the partial amount (Cash, UPI, etc.)
    creditsUsed: number;
    transportDetails: TransportDetails;
    invoiceId: string;
    billingType: BillingType;
    tandc: boolean;
    billDiscountType: DiscountType;
    billDiscountValue: number;
    billDiscountSource: DiscountSource;
    invoiceNote: string;
    invoiceAttachments: InvoiceAttachment[];
    paymentRef: string;
    billingTaxMode: BillingTaxMode;
    nonGstSubMode: NonGstSubMode;
    dueDate: Date | null;
}
