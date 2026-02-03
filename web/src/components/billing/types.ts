// Shared types for the billing flow
export interface Product {
    id: string | number;
    name: string;
    price: number;
    stock: number;
    sku?: string;
    hsn: string;
    unit: string;
    isActive?: boolean;
}

export interface CartItem extends Product {
    qty: number;
    gstRate: number; // Fetched from HSN Master when added to cart
}

export interface Customer {
    id?: string;
    name: string;
    phone?: string;
    email?: string;
    gstin?: string;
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
    // Transport & Order Details
    poNumber?: string;
    vehicleNumber?: string;
    transportMode?: string;
}

export interface TransportDetails {
    poNumber: string;
    vehicleNumber: string;
    placeOfSupply: string;
    transportMode: string;
}

export interface BillingTotals {
    subtotal: number;
    totalTax: number;
    grandTotal: number;
    count: number;
}

export type BillingStep = 1 | 2 | 3 | 4;

export interface BillingState {
    currentStep: BillingStep;
    customer: Customer;
    cart: CartItem[];
    paymentMode: string;
    partialAmount: string;
    transportDetails: TransportDetails;
    invoiceId: string;
}
