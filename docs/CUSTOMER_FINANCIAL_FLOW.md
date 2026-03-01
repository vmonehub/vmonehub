# Customer Financial Flow & Ledger System

This document outlines the complete financial workflow for managing customer credits, debits, advances, and invoice settlements within the VMark Ledger system.

## 1. Overview
The system tracks every financial interaction with a customer. It maintains a running balance for each customer, where:
- **Debits (+)**: Increase the customer's total due (e.g., Sales Invoices on Credit/Due).
- **Credits (-)**: Decrease the customer's total due or increase their advance balance (e.g., Payments, Advances).

---

## 2. Core Components

### A. Customer Ledger (Transactions)
A central table `CustomerLedger` records every financial event.
- **Fields**: `Date`, `Transaction Type`, `Reference (Invoice/Payment ID)`, `Debit Amount`, `Credit Amount`, `Running Balance`, `Notes`.

### B. Transaction Types
| Type | Category | Description |
| :--- | :--- | :--- |
| **Sales Invoice** | Debit | Generated when a customer buys products on "Due" or "Partial" payment mode. |
| **Advance Payment** | Credit | When a customer pays an amount upfront without a specific invoice. |
| **Invoice Payment** | Credit | When a customer pays against a specific pending invoice. |
| **Manual Adjustment** | Both | Used to "Close" amounts manually or handle discounts/bad debts. |

---

## 3. Detailed Workflows

### 3.1 Recording an Advance
A user can enter an advance amount for a customer even if there is no pending bill.
1.  Navigate to **Customer Lifecycle > Ledger**.
2.  Click **"Add Advance/Payment"**.
3.  Select **Customer**, enter **Amount**, **Payment Mode** (Cash/UPI/etc.), and **Date**.
4.  **Action**: System creates a `CREDIT` entry in the `CustomerLedger`.

### 3.2 Sales with Credits (Due/Partial)
When creating an invoice:
- **Payment Mode: Due**
    - `Invoice` status: `UNPAID`.
    - `CustomerLedger`: 1 Debit entry for the full `Grand Total`.
- **Payment Mode: Partial**
    - `Invoice` status: `PARTIALLY_PAID`.
    - `CustomerLedger`: 1 Debit entry for `Grand Total`.
    - `CustomerLedger`: 1 Credit entry for `Amount Paid`.

### 3.3 Viewing & Filtering Ledger
When a customer is selected, a dedicated table shows their history:
- **Filters**: Date Range, Transaction Type (Invoice vs Payment), Status (All/Due/Settled).
- **Summary**: Shows "Total Invoiced", "Total Paid", and "Current Outstanding Balance".

### 3.4 Manual Invoice Closing (Settlement)
If an invoice is partially paid and the user wants to settle the remaining balance manually (e.g., Rounding off or Final Settlement):
1.  View the list of **Pending Invoices** for the customer.
2.  Select an invoice and click **"Close Manually"**.
3.  Enter the **Closing Amount** (e.g., If ₹102 is due and customer paid ₹100, user can close the remaining ₹2 as a discount/adjustment).
4.  **Action**: 
    - Update `Invoice.balanceDue` to ₹0.
    - Update `Invoice.paymentStatus` to `PAID`.
    - Create a `CustomerLedger` credit entry for the adjusted amount.

---

## 4. Technical Implementation Plan

### 4.1 Schema Updates (Prisma)
```prisma
// New model for tracking every financial move
model CustomerLedger {
  id          String   @id @default(uuid())
  tenantId    String
  customerId  String
  date        DateTime @default(now())
  type        String   // "DEBIT" or "CREDIT"
  refType     String   // "INVOICE", "PAYMENT", "ADVANCE", "ADJUSTMENT"
  refId       String?  // Linked Invoice ID or Payment ID
  amount      Decimal
  description String?
  
  customer    Customer @relation(fields: [customerId], references: [id])
  tenant      Tenant   @relation(fields: [tenantId], references: [id])
  createdAt   DateTime @default(now())
}
```

### 4.2 API Endpoints
- `POST /ledger/advance`: Create an advance credit for a customer.
- `GET /ledger/:customerId`: Fetch transaction history with filters.
- `POST /ledger/close-invoice`: Manually settle a specific invoice.

### 4.3 UI Requirements
- **Ledger Tab in Customer Profile**: A searchable, filterable table.
- **Color Coding**: 
    - Debits (Red/Due)
    - Credits (Green/Paid)
- **Settlement Dialog**: To select pending invoices and apply payments.

---

## 5. Reporting
The ledger data will be used to generate:
- **Customer Statement**: A PDF of all transactions for a specific period.
- **Aging Report**: List of customers with unpaid dues sorted by date.
- **Advance Summary**: List of customers with credit balances (Advances).
