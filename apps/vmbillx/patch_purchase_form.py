import re

with open('src/components/purchases/OnepagePurchaseForm.tsx', 'r') as f:
    content = f.read()

# Replace the component Name
content = content.replace('export function PurchaseForm', 'export function OnepagePurchaseForm')

new_jsx = """
    return (
        <div className="flex flex-col h-full w-full bg-[var(--bg-primary)] overflow-hidden">
            {/* ── top bar ─────────────────────────────────────────────────── */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--card-border)] bg-[var(--card-bg)] shrink-0 print:hidden">
                <div className="flex items-center gap-3">
                    <button onClick={() => router.back()} className="p-2 rounded-lg hover:bg-[var(--bg-secondary)] text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors">
                        <ArrowLeft size={18} />
                    </button>
                    <div>
                        <p className="text-[10px] font-bold uppercase tracking-widest text-[var(--text-muted)]">New Document</p>
                        <h1 className="text-base font-black text-[var(--text-primary)] leading-tight">{title}</h1>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <button onClick={() => router.push(backPath)}
                        className="hidden sm:flex items-center gap-1.5 h-9 px-4 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] transition-colors">
                        Cancel
                    </button>
                    <button onClick={() => handleSave(false)} disabled={isSubmitting}
                        className="hidden sm:flex items-center gap-1.5 h-9 px-4 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] text-sm font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] transition-colors disabled:opacity-50">
                        <Save size={14} /> {isSubmitting ? 'Saving...' : 'Save Draft'}
                    </button>
                    <button onClick={() => handleSave(true)} disabled={isSubmitting}
                        className="flex items-center gap-1.5 h-9 px-5 rounded-lg bg-[var(--primary)] text-white text-sm font-black hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60 shadow-sm">
                        <Send size={14} /> {isSubmitting ? 'Posting...' : 'Post Invoice'}
                    </button>
                </div>
            </div>

            {/* ── main body ─────────────────────────────────────────────── */}
            <div className="flex flex-1 min-h-0 overflow-hidden">
                {/* LEFT COLUMN */}
                <div className="flex-1 overflow-y-auto custom-scrollbar">
                    <div className="p-4 space-y-4 max-w-5xl">

                        {/* ── SUPPLIER + INVOICE META ── */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {/* Supplier card */}
                            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4 relative">
                                <div className="flex items-center justify-between mb-3">
                                    <p className="block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1">Supplier</p>
                                    <button onClick={() => openAddSupplierInline({})}
                                        className="flex items-center gap-1 text-[10px] font-bold text-[var(--primary)] hover:underline">
                                        + Add Supplier
                                    </button>
                                </div>
                                <Combobox
                                    options={suppliers.map(s => ({ value: String(s.id), label: s.name, full: s }))}
                                    value={supplier?.id ? String(supplier.id) : ''}
                                    onChange={(val: string) => setSupplier(suppliers.find(s => String(s.id) === val))}
                                    placeholder="Search supplier..."
                                />
                                {supplier && (
                                    <div className="mt-3 pt-3 border-t border-[var(--card-border)] flex items-start gap-3">
                                        <div className="w-10 h-10 rounded-xl bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center font-black text-sm shrink-0">
                                            {supplier.name.substring(0, 2).toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <p className="font-black text-[var(--text-primary)] text-sm truncate">{supplier.name}</p>
                                            {supplier.phone && <p className="text-xs text-[var(--text-secondary)]">{supplier.phone}</p>}
                                            {supplier.gstin && <p className="text-[10px] text-[var(--text-muted)] font-mono">{supplier.gstin}</p>}
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Invoice meta */}
                            <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] p-4 grid grid-cols-2 gap-3">
                                <div className="col-span-2 sm:col-span-1">
                                    <label className="block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1">Invoice No.</label>
                                    <input value={invoiceNo} onChange={e => setInvoiceNo(e.target.value)} placeholder="INV-001"
                                        className="w-full h-9 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all" />
                                </div>
                                <div className="col-span-2 sm:col-span-1">
                                    <label className="block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1">Invoice Date</label>
                                    <input type="date" value={date} onChange={e => setDate(e.target.value)} 
                                        className="w-full h-9 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all" />
                                </div>
                                <div className="col-span-2 sm:col-span-1">
                                    <label className="block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1">Due Date</label>
                                    <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} 
                                        className="w-full h-9 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all" />
                                </div>
                                <div className="col-span-2 sm:col-span-1">
                                    <label className="block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1">Supplier GSTIN</label>
                                    <input value={supplierGstinInput} onChange={e => setSupplierGstinInput(e.target.value.toUpperCase())} placeholder="33AAAAA0000A1Z5"
                                        className="w-full h-9 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all" />
                                </div>
                            </div>
                        </div>

                        {/* ── LINE ITEMS TABLE ── */}
                        <div className="rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] overflow-hidden">
                            {/* Import Banner */}
                            <div className="p-3 border-b border-[var(--card-border)] bg-gradient-to-r from-blue-500/10 to-[var(--bg-secondary)] flex items-center justify-between">
                                <div className="flex gap-3 items-center">
                                    <div className="w-8 h-8 rounded-lg bg-blue-500 flex items-center justify-center shrink-0">
                                        <FileText size={16} className="text-white" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-[var(--text-primary)]">Invoice Line Items</p>
                                        <p className="text-[10px] text-[var(--text-secondary)]">{items.length} item(s) • Document: {attachment ? attachment.name : 'None attached'}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2">
                                    <input type="file" ref={fileInputRef} onChange={handleImportDocFile} accept="application/pdf,.pdf,image/*,.jpg,.jpeg,.png,.tiff,.tif,.bmp,.webp" className="hidden" disabled={isExtractingInvoice} />
                                    <button onClick={handleImportDocClick} disabled={isExtractingInvoice}
                                        className="h-8 px-3 rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] text-xs font-bold text-[var(--text-secondary)] hover:bg-[var(--bg-secondary)] transition-colors flex items-center gap-1.5">
                                        <Upload size={14} /> {isExtractingInvoice ? 'Processing...' : 'Import OCR'}
                                    </button>
                                    {attachment && (
                                        <button onClick={() => handleExtractInvoice()} disabled={isExtractingInvoice}
                                            className="h-8 px-3 rounded-lg bg-blue-50 text-blue-600 text-xs font-bold hover:bg-blue-100 transition-colors flex items-center gap-1.5">
                                            {isExtractingInvoice ? 'Running...' : 'Review OCR'}
                                        </button>
                                    )}
                                </div>
                            </div>

                            {/* table header */}
                            <div className="grid text-[10px] font-black uppercase tracking-widest text-[var(--text-muted)] border-b border-[var(--card-border)] px-3 py-2 bg-[var(--bg-secondary)]"
                                style={{ gridTemplateColumns: 'minmax(200px, 1fr) 100px 70px 90px 70px 70px 24px' }}>
                                <span>Item / Service</span>
                                <span>HSN</span>
                                <span className="text-center">Qty</span>
                                <span className="text-center">Price (₹)</span>
                                <span className="text-center">Tax %</span>
                                <span className="text-right">Total</span>
                                <span></span>
                            </div>

                            {/* rows */}
                            <div>
                                {items.map((item, idx) => (
                                    <div key={item.id} className={`grid items-center px-3 py-2 gap-2 border-b border-[var(--card-border)]/50 hover:bg-[var(--bg-secondary)]/50 transition-colors ${idx % 2 === 0 ? '' : 'bg-[var(--bg-secondary)]/20'}`}
                                        style={{ gridTemplateColumns: 'minmax(200px, 1fr) 100px 70px 90px 70px 70px 24px' }}>
                                        {item.description && item.itemId && item.itemId !== 'MANUAL' ? (
                                            <div className="flex items-center justify-between gap-1 overflow-hidden">
                                                <span className="text-sm font-semibold text-[var(--text-primary)] truncate">{item.description}</span>
                                                <button onClick={() => updateItemFields(item.id, { itemId: '', description: '', hsn: '', price: 0 })}
                                                    className="text-[10px] text-blue-500 hover:underline font-bold shrink-0">Change
                                                </button>
                                            </div>
                                        ) : (
                                            <Combobox
                                                options={inventoryItems.map(p => ({ value: String(p.id), label: p.name, full: p }))}
                                                value={item.itemId === 'MANUAL' ? '' : item.itemId}
                                                onChange={(val: string) => {
                                                    const prod = inventoryItems.find(p => String(p.id) === val);
                                                    if (prod) {
                                                        updateItemFields(item.id, {
                                                            itemId: String(prod.id),
                                                            description: prod.name,
                                                            hsn: prod.hsn || '',
                                                            price: Number(prod.standardCost ?? prod.purchasePrice ?? prod.price ?? 0).toFixed(2),
                                                            gst: Number(prod.gst ?? prod.taxRate ?? prod.gstRate ?? defaultGstRate)
                                                        });
                                                    }
                                                }}
                                                placeholder="Select or type..."
                                            />
                                        )}
                                        <input value={item.hsn} onChange={e => updateItem(item.id, 'hsn', e.target.value)}
                                            placeholder="Code" className="text-xs font-mono text-[var(--text-primary)] bg-transparent outline-none border-b border-transparent focus:border-[var(--primary)] w-full py-0.5" />
                                        <input value={qtyDrafts[String(item.id)] ?? (item.qty > 0 ? String(item.qty) : (item.qty === 0 ? '0' : ''))}
                                            onChange={e => handleQtyChange(item.id, e.target.value)}
                                            onBlur={() => handleQtyBlur(item.id)}
                                            className="text-sm text-center font-bold text-[var(--text-primary)] bg-transparent outline-none border-b border-transparent focus:border-[var(--primary)] w-full py-0.5" />
                                        <input value={priceDrafts[String(item.id)] ?? (item.price > 0 ? String(item.price) : (item.price === 0 ? '0' : ''))}
                                            onChange={e => handlePriceChange(item.id, e.target.value)}
                                            onBlur={() => handlePriceBlur(item.id)}
                                            className="text-sm text-center font-bold text-[var(--text-primary)] bg-transparent outline-none border-b border-transparent focus:border-[var(--primary)] w-full py-0.5" />
                                        <select value={item.gst} onChange={e => updateItem(item.id, 'gst', e.target.value)}
                                            className="text-xs text-center text-[var(--text-primary)] bg-transparent outline-none border-b border-transparent focus:border-[var(--primary)] w-full py-0.5">
                                            {buildGstRateOptions(gstRates, item.gst).map(g => <option key={g} value={g}>{g}%</option>)}
                                        </select>
                                        <p className="text-sm font-black text-right text-[var(--primary)] text-nowrap">₹ {Number(item.total).toFixed(2)}</p>
                                        <button onClick={() => removeItem(item.id)} className="text-[var(--text-muted)] hover:text-red-500 transition-colors flex items-center justify-center">
                                            <Trash2 size={14} />
                                        </button>
                                    </div>
                                ))}
                            </div>
                            <div className="p-2 border-t border-[var(--card-border)]">
                                <button onClick={addItem} className="flex items-center gap-1.5 h-8 px-3 rounded-lg bg-[var(--primary)]/10 text-[var(--primary)] text-xs font-black hover:bg-[var(--primary)]/20 transition-colors">
                                    <Plus size={13} /> Add Item
                                </button>
                            </div>
                        </div>
                    </div>
                </div>

                {/* RIGHT PANEL — Summary + Payment */}
                <div className="w-[280px] xl:w-[320px] shrink-0 border-l border-[var(--card-border)] bg-[var(--card-bg)] overflow-y-auto flex flex-col print:hidden">
                    <div className="p-4 space-y-4 flex-1">
                        {/* Summary / Totals */}
                        <div className="space-y-1.5">
                            <p className="block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1">Tax Breakdown & Total</p>
                            <div className="rounded-xl bg-[var(--bg-secondary)] p-3 space-y-1.5 text-sm">
                                <div className="flex justify-between text-[var(--text-secondary)]">
                                    <span>Subtotal</span><span className="font-bold text-[var(--text-primary)]">₹ {subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between text-[var(--text-secondary)]">
                                    <span>CGST</span><span className="font-bold">₹ {cgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between text-[var(--text-secondary)]">
                                    <span>SGST</span><span className="font-bold">₹ {sgst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between text-[var(--text-secondary)]">
                                    <span>IGST</span><span className="font-bold">₹ {igst.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>
                                <div className="flex justify-between items-center text-[var(--text-muted)] text-xs pt-1 border-t border-[var(--card-border)]">
                                    <span>Rounding Off</span><span className="font-bold">₹ {rounding.toFixed(2)}</span>
                                </div>
                                <div className="border-t border-[var(--card-border)] pt-2 flex justify-between items-center">
                                    <span className="font-black text-[var(--text-primary)] uppercase text-xs">Final Amount</span>
                                    <span className="text-xl font-black text-[var(--primary)]">₹ {roundedTotal.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
                                </div>
                            </div>
                        </div>

                        {/* Payment Method */}
                        <div className="space-y-2">
                            <p className="block text-[10px] font-black uppercase tracking-[0.14em] text-[var(--text-muted)] mb-1">Payment Details</p>
                            <div className="grid grid-cols-3 gap-1.5">
                                {['PAID', 'PARTIAL', 'UNPAID'].map(status => (
                                    <button key={status} onClick={() => { setPaymentStatus(status as any); if (status === 'PAID') setPaidAmount(String(roundedTotal)); if (status === 'UNPAID') setPaidAmount('0'); }}
                                        className={`py-2 px-1 rounded-lg border text-[10px] font-black transition-all ${paymentStatus === status ? 'bg-[var(--primary)] border-[var(--primary)] text-white shadow-sm' : 'border-[var(--card-border)] text-[var(--text-secondary)] hover:border-[var(--primary)]/50'}`}>
                                        {status}
                                    </button>
                                ))}
                            </div>

                            {paymentStatus !== 'UNPAID' && (
                                <div className="space-y-2 pt-2 animate-in fade-in slide-in-from-top-2">
                                    {paymentStatus === 'PARTIAL' && (
                                        <div className="p-3 bg-orange-500/10 rounded-xl border border-orange-300/40 space-y-2">
                                            <p className="text-[10px] font-black text-orange-600 uppercase tracking-widest">Paid Amount</p>
                                            <div className="relative">
                                                <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-orange-500 font-bold text-sm">₹</span>
                                                <input type="number" value={paidAmount} onChange={e => setPaidAmount(e.target.value)}
                                                    className="w-full h-9 rounded-lg border border-orange-300/50 bg-white/50 pl-7 pr-3 text-sm font-black text-[var(--text-primary)] outline-none focus:ring-2 focus:ring-orange-400/30" />
                                            </div>
                                        </div>
                                    )}
                                    <select value={paymentMode} onChange={e => setPaymentMode(e.target.value)}
                                        className="w-full h-9 rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all">
                                        <option value="CASH">Cash</option>
                                        <option value="UPI">UPI / QR</option>
                                        <option value="BANK">Bank Transfer</option>
                                        <option value="CHEQUE">Cheque</option>
                                        <option value="CARD">Credit/Debit Card</option>
                                    </select>
                                    <input value={paymentRef} onChange={e => setPaymentRef(e.target.value)} placeholder="Ref / Txn ID"
                                        className="w-full h-9 rounded-lg border border-[var(--card-border)] bg-[var(--bg-secondary)] px-3 text-sm text-[var(--text-primary)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20 transition-all" />
                                </div>
                            )}
                        </div>

                        {requiresPdfAttachment && !attachment && (
                            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-700 text-xs font-bold">
                                ⚠ Invoice attachment required before posting.
                            </div>
                        )}
                    </div>

                    {/* bottom save bar */}
                    <div className="p-4 border-t border-[var(--card-border)] space-y-2">
                        <button onClick={() => handleSave(true)} disabled={isSubmitting}
                            className="w-full h-11 rounded-xl bg-[var(--primary)] text-white font-black text-sm flex items-center justify-center gap-2 hover:bg-[var(--primary-hover)] transition-colors disabled:opacity-60 shadow-md">
                            {isSubmitting ? <RefreshCw size={16} className="animate-spin" /> : <Send size={16} />}
                            {title.includes('Edit') ? 'Update Invoice' : 'Post Invoice'}
                        </button>
                        <button onClick={() => handleSave(false)} disabled={isSubmitting}
                            className="w-full h-9 rounded-xl border border-[var(--card-border)] text-[var(--text-secondary)] font-bold text-xs flex items-center justify-center gap-2 hover:bg-[var(--bg-secondary)] transition-colors disabled:opacity-60">
                            <Save size={13} /> {isSubmitting ? 'Saving...' : 'Save Draft'}
                        </button>
                    </div>
                </div>
            </div>

            <PortalModal
"""

start_marker = "    return ("
end_marker = "            <PortalModal"

start_idx = content.find(start_marker)
end_idx = content.find(end_marker, start_idx)

if start_idx != -1 and end_idx != -1:
    final_content = content[:start_idx] + new_jsx + content[end_idx + len(end_marker):]
    with open('src/components/purchases/OnepagePurchaseForm.tsx', 'w') as f:
        f.write(final_content)
    print("Patched successfully")
else:
    print("Could not find markers")
