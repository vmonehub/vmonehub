import React from 'react';
import { InvoiceData } from '../../types/invoice';

interface InvoiceDisplayProps {
  data: InvoiceData;
}

const InfoRow: React.FC<{ label: string; value: string | number | undefined }> = ({ label, value }) => (
  <div className="flex justify-between py-3 border-b border-[var(--card-border)]">
    <dt className="text-sm font-medium text-[var(--text-secondary)]">{label}</dt>
    <dd className="text-sm text-[var(--text-primary)] text-right">{value || 'N/A'}</dd>
  </div>
);

const AddressBlock: React.FC<{ title: string; name: string; address: string | undefined }> = ({ title, name, address }) => (
    <div className="p-4 bg-[var(--bg-secondary)] rounded-lg">
        <h4 className="font-semibold text-[var(--text-secondary)]">{title}</h4>
        <p className="text-sm font-bold mt-1 text-[var(--text-primary)]">{name || 'N/A'}</p>
        <p className="text-sm text-[var(--text-muted)] whitespace-pre-wrap">{address || 'N/A'}</p>
    </div>
);

const InvoiceDisplay: React.FC<InvoiceDisplayProps> = ({ data }) => {
    
  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: data.currency || 'INR',
    }).format(amount);
  };
  
  return (
    <div className="space-y-6 animate-fade-in w-full text-left">
      <div className="p-4 bg-indigo-50 dark:bg-indigo-900/30 rounded-lg text-center">
        <p className="text-sm text-indigo-800 dark:text-indigo-200">Total Amount</p>
        <p className="text-3xl font-bold text-indigo-600 dark:text-indigo-400">{formatCurrency(data.totalAmount)}</p>
      </div>

      <dl>
        <InfoRow label="Invoice Number" value={data.invoiceNumber} />
        <InfoRow label="Invoice Date" value={data.invoiceDate} />
        <InfoRow label="Due Date" value={data.dueDate} />
        {data.supplierGstin && <InfoRow label="Supplier GSTIN" value={data.supplierGstin} />}
      </dl>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <AddressBlock title="From" name={data.vendorName} address={data.vendorAddress} />
        <AddressBlock title="To" name={data.customerName} address={data.customerAddress} />
      </div>

      <div>
        <h3 className="text-lg font-semibold mb-2 text-[var(--text-primary)]">Line Items</h3>
        <div className="overflow-x-auto border border-[var(--card-border)] rounded-lg">
          <table className="min-w-full divide-y divide-[var(--card-border)]">
            <thead className="bg-[var(--bg-secondary)]">
              <tr>
                <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">Description</th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">HSN</th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">Qty</th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">Unit Price</th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">GST%</th>
                <th scope="col" className="px-6 py-3 text-right text-xs font-medium text-[var(--text-muted)] uppercase tracking-wider">Total</th>
              </tr>
            </thead>
            <tbody className="bg-[var(--card-bg)] divide-y divide-[var(--card-border)]">
              {data.lineItems.map((item, index) => (
                <tr key={index}>
                  <td className="px-6 py-4 text-sm font-medium text-[var(--text-primary)]">{item.description}</td>
                  <td className="px-6 py-4 text-sm text-[var(--text-secondary)] text-right">{item.hsnCode || '-'}</td>
                  <td className="px-6 py-4 text-sm text-[var(--text-secondary)] text-right">{item.quantity}</td>
                  <td className="px-6 py-4 text-sm text-[var(--text-secondary)] text-right">{formatCurrency(item.unitPrice)}</td>
                  <td className="px-6 py-4 text-sm text-[var(--text-secondary)] text-right">{item.taxPercentage != null ? `${item.taxPercentage}%` : '-'}</td>
                  <td className="px-6 py-4 text-sm text-[var(--text-secondary)] text-right">{formatCurrency(item.lineTotal)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default InvoiceDisplay;
