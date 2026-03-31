export interface LineItem {
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  hsnCode?: string;
  taxPercentage?: number;
}

export interface InvoiceData {
  invoiceNumber: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  currency: string;
  vendorName: string;
  vendorAddress: string;
  customerName: string;
  customerAddress: string;
  supplierGstin?: string;
  cgst?: number;
  sgst?: number;
  rawText?: string[];
  lineItems: LineItem[];
}
