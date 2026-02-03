'use client';
import React, { useState, useEffect } from 'react';
import { Customer } from '../types';
import { Button } from '@/components/ui/Button';

interface CustomerSelectionStepProps {
    customer: Customer;
    onCustomerChange: (customer: Customer) => void;
    onNext: () => void;
}

export function CustomerSelectionStep({
    customer,
    onCustomerChange,
    onNext
}: CustomerSelectionStepProps) {
    const [activeTab, setActiveTab] = useState<'existing' | 'new'>('existing');
    const [searchQuery, setSearchQuery] = useState('');
    const [existingCustomers, setExistingCustomers] = useState<Customer[]>([]);
    const [errors, setErrors] = useState<Record<string, string>>({});

    // Fetch existing customers
    useEffect(() => {
        const fetchCustomers = async () => {
            try {
                const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
                const token = localStorage.getItem('token');
                const res = await fetch(`${API_URL}/customers`, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });
                if (res.ok) {
                    const data = await res.json();
                    setExistingCustomers(data);
                }
            } catch (e) {
                console.error('Failed to fetch customers:', e);
            }
        };
        fetchCustomers();
    }, []);

    const filteredCustomers = existingCustomers.filter(c =>
        c.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (c.phone && c.phone.includes(searchQuery)) ||
        (c.gstin && c.gstin.toLowerCase().includes(searchQuery.toLowerCase()))
    );

    const handleSelectCustomer = (selectedCustomer: Customer) => {
        onCustomerChange(selectedCustomer);
        setActiveTab('new');
    };

    const handleFieldChange = (field: keyof Customer, value: any) => {
        onCustomerChange({ ...customer, [field]: value });
        if (errors[field]) {
            setErrors(prev => ({ ...prev, [field]: '' }));
        }
    };

    const validateGSTIN = (gstin: string): boolean => {
        if (!gstin) return true;
        const gstinRegex = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
        return gstinRegex.test(gstin);
    };

    const handleNext = () => {
        const newErrors: Record<string, string> = {};

        // Basic details validation
        if (!customer.name || customer.name.trim() === '') {
            newErrors.name = 'Customer name is required';
        }

        if (customer.gstin && !validateGSTIN(customer.gstin)) {
            newErrors.gstin = 'Invalid GSTIN format';
        }

        // Address validation
        if (!customer.billingAddress || customer.billingAddress.trim() === '') {
            newErrors.billingAddress = 'Billing address is required';
        }
        if (!customer.billingCity || customer.billingCity.trim() === '') {
            newErrors.billingCity = 'City is required';
        }
        if (!customer.billingPinCode || customer.billingPinCode.trim() === '') {
            newErrors.billingPinCode = 'Pin Code is required';
        }

        if (!customer.sameAsBilling) {
            if (!customer.shippingAddress || customer.shippingAddress.trim() === '') {
                newErrors.shippingAddress = 'Shipping address is required';
            }
            if (!customer.shippingCity || customer.shippingCity.trim() === '') {
                newErrors.shippingCity = 'City is required';
            }
            if (!customer.shippingPinCode || customer.shippingPinCode.trim() === '') {
                newErrors.shippingPinCode = 'Pin Code is required';
            }
        }

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        onNext();
    };

    return (
        <div className="max-w-7xl mx-auto p-6">
            {/* Header */}
            <div className="mb-6">
                <h2 className="text-2xl font-bold text-gray-800">Step 1: Customer Intake</h2>
                <div className="flex items-center justify-between mt-2">
                    <p className="text-sm text-blue-600">Next: Item Selection & Pricing</p>
                    <div className="text-sm text-gray-500">25% Complete</div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Left Sidebar - Existing Customers */}
                <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
                    <input
                        type="text"
                        placeholder="Search existing customer..."
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 outline-none mb-4"
                    />

                    <div className="mb-3 flex justify-between items-center">
                        <h3 className="text-xs font-bold text-gray-500 uppercase">Recent Customers</h3>
                        <button className="text-xs text-blue-600 hover:underline">View All</button>
                    </div>

                    <div className="space-y-2 max-h-64 overflow-y-auto">
                        {filteredCustomers.slice(0, 10).map((c) => (
                            <button
                                key={c.id}
                                onClick={() => handleSelectCustomer(c)}
                                className="w-full text-left p-3 rounded-lg hover:bg-blue-50 border border-gray-100 transition-colors"
                            >
                                <div className="flex items-center gap-2">
                                    <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 font-bold text-sm">
                                        {c.name.substring(0, 2).toUpperCase()}
                                    </div>
                                    <div className="flex-1">
                                        <div className="font-medium text-sm text-gray-800">{c.name}</div>
                                        {c.gstin && <div className="text-xs text-gray-500">GSTIN: {c.gstin}</div>}
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>

                    <button
                        onClick={() => {
                            onCustomerChange({ name: '', isWalkin: false });
                            setActiveTab('new');
                        }}
                        className="w-full mt-4 py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg transition-colors flex items-center justify-center gap-2"
                    >
                        <span>👤</span> Add New Customer
                    </button>
                </div>

                {/* Right Section - Customer Form */}
                <div className="lg:col-span-2 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
                    {/* Tabs */}
                    <div className="flex gap-4 mb-6 border-b border-gray-200">
                        <button
                            onClick={() => setActiveTab('existing')}
                            className={`py-2 px-1 font-medium text-sm ${activeTab === 'existing'
                                ? 'text-blue-600 border-b-2 border-blue-600'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            Existing Details
                        </button>
                        <button
                            onClick={() => setActiveTab('new')}
                            className={`py-2 px-1 font-medium text-sm ${activeTab === 'new'
                                ? 'text-blue-600 border-b-2 border-blue-600'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            New Customer Entry
                        </button>
                    </div>

                    {/* Business Identity */}
                    <div className="mb-6">
                        <h3 className="text-sm font-bold text-gray-700 mb-3 flex items-center gap-2">
                            <span className="text-blue-600">🏢</span> Business Identity
                        </h3>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">
                                    Legal Business Name<span className="text-red-500">*</span>
                                </label>
                                <input
                                    type="text"
                                    placeholder="e.g. Acme Corporation Pvt Ltd"
                                    value={customer.name}
                                    onChange={(e) => handleFieldChange('name', e.target.value)}
                                    className={`w-full px-3 py-2 border ${errors.name ? 'border-red-500' : 'border-gray-300'} rounded-lg text-sm focus:border-blue-500 outline-none`}
                                />
                                {errors.name && <p className="text-xs text-red-500 mt-1">{errors.name}</p>}
                            </div>
                            <div className="relative">
                                <label className="block text-xs font-medium text-gray-700 mb-1">
                                    GSTIN<span className="text-red-500">*</span>
                                </label>
                                <div className="flex gap-2">
                                    <input
                                        type="text"
                                        placeholder="15-digit GST Identification"
                                        value={customer.gstin || ''}
                                        onChange={(e) => handleFieldChange('gstin', e.target.value.toUpperCase())}
                                        maxLength={15}
                                        className={`flex-1 px-3 py-2 border ${errors.gstin ? 'border-red-500' : 'border-gray-300'} rounded-lg text-sm focus:border-blue-500 outline-none`}
                                    />
                                    <button className="px-4 py-2 bg-blue-100 text-blue-600 text-xs font-bold rounded-lg hover:bg-blue-200">
                                        Verify
                                    </button>
                                </div>
                                {errors.gstin && <p className="text-xs text-red-500 mt-1">{errors.gstin}</p>}
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">
                                    Place of Supply<span className="text-red-500">*</span>
                                </label>
                                <select
                                    value={customer.placeOfSupply || '33 - Tamil Nadu'}
                                    onChange={(e) => handleFieldChange('placeOfSupply', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 outline-none"
                                >
                                    <option>33 - Tamil Nadu</option>
                                    <option>29 - Karnataka</option>
                                    <option>32 - Kerala</option>
                                    <option>27 - Maharashtra</option>
                                    <option>07 - Delhi</option>
                                    <option>36 - Telangana</option>
                                    <option>09 - Uttar Pradesh</option>
                                    <option>19 - West Bengal</option>
                                </select>
                            </div>
                            <div>
                                <label className="block text-xs font-medium text-gray-700 mb-1">
                                    Registration Type
                                </label>
                                <select
                                    value={customer.registrationType || 'Regular Taxpayer'}
                                    onChange={(e) => handleFieldChange('registrationType', e.target.value)}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 outline-none"
                                >
                                    <option>Regular Taxpayer</option>
                                    <option>Composition</option>
                                    <option>Unregistered</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* Addresses */}
                    <div className="grid grid-cols-2 gap-6 mb-6">
                        {/* Billing Address */}
                        <div>
                            <h3 className="text-sm font-bold text-gray-700 mb-3">BILLING ADDRESS</h3>
                            <div className="mb-3">
                                <label className="block text-xs font-medium text-gray-700 mb-1">
                                    Address<span className="text-red-500">*</span>
                                </label>
                                <textarea
                                    placeholder="Street Address, Building Name..."
                                    value={customer.billingAddress || ''}
                                    onChange={(e) => handleFieldChange('billingAddress', e.target.value)}
                                    rows={3}
                                    className={`w-full px-3 py-2 border ${errors.billingAddress ? 'border-red-500' : 'border-gray-300'} rounded-lg text-sm focus:border-blue-500 outline-none resize-none`}
                                />
                                {errors.billingAddress && <p className="text-xs text-red-500 mt-1">{errors.billingAddress}</p>}
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">
                                        City<span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="City"
                                        value={customer.billingCity || ''}
                                        onChange={(e) => handleFieldChange('billingCity', e.target.value)}
                                        className={`w-full px-3 py-2 border ${errors.billingCity ? 'border-red-500' : 'border-gray-300'} rounded-lg text-sm focus:border-blue-500 outline-none`}
                                    />
                                    {errors.billingCity && <p className="text-xs text-red-500 mt-1">{errors.billingCity}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">
                                        PIN Code<span className="text-red-500">*</span>
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="PIN Code"
                                        value={customer.billingPinCode || ''}
                                        onChange={(e) => handleFieldChange('billingPinCode', e.target.value)}
                                        maxLength={6}
                                        className={`w-full px-3 py-2 border ${errors.billingPinCode ? 'border-red-500' : 'border-gray-300'} rounded-lg text-sm focus:border-blue-500 outline-none`}
                                    />
                                    {errors.billingPinCode && <p className="text-xs text-red-500 mt-1">{errors.billingPinCode}</p>}
                                </div>
                            </div>
                        </div>

                        {/* Shipping Address */}
                        <div>
                            <div className="flex justify-between items-center mb-3">
                                <h3 className="text-sm font-bold text-gray-700">SHIPPING ADDRESS</h3>
                                <label className="flex items-center gap-2 text-xs text-gray-600 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={customer.sameAsBilling || false}
                                        onChange={(e) => {
                                            const checked = e.target.checked;
                                            handleFieldChange('sameAsBilling', checked);
                                            if (checked) {
                                                handleFieldChange('shippingAddress', customer.billingAddress);
                                                handleFieldChange('shippingCity', customer.billingCity);
                                                handleFieldChange('shippingPinCode', customer.billingPinCode);
                                            }
                                        }}
                                        className="rounded text-blue-600"
                                    />
                                    Same as Billing
                                </label>
                            </div>
                            <div className="mb-3">
                                <label className="block text-xs font-medium text-gray-700 mb-1">
                                    Address{!customer.sameAsBilling && <span className="text-red-500">*</span>}
                                </label>
                                <textarea
                                    placeholder="Street Address, Building Name..."
                                    value={customer.shippingAddress || ''}
                                    onChange={(e) => handleFieldChange('shippingAddress', e.target.value)}
                                    disabled={customer.sameAsBilling}
                                    rows={3}
                                    className={`w-full px-3 py-2 border ${errors.shippingAddress ? 'border-red-500' : 'border-gray-300'} rounded-lg text-sm focus:border-blue-500 outline-none resize-none disabled:bg-gray-50`}
                                />
                                {errors.shippingAddress && <p className="text-xs text-red-500 mt-1">{errors.shippingAddress}</p>}
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">
                                        City{!customer.sameAsBilling && <span className="text-red-500">*</span>}
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="City"
                                        value={customer.shippingCity || ''}
                                        onChange={(e) => handleFieldChange('shippingCity', e.target.value)}
                                        disabled={customer.sameAsBilling}
                                        className={`w-full px-3 py-2 border ${errors.shippingCity ? 'border-red-500' : 'border-gray-300'} rounded-lg text-sm focus:border-blue-500 outline-none disabled:bg-gray-50`}
                                    />
                                    {errors.shippingCity && <p className="text-xs text-red-500 mt-1">{errors.shippingCity}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 mb-1">
                                        PIN Code{!customer.sameAsBilling && <span className="text-red-500">*</span>}
                                    </label>
                                    <input
                                        type="text"
                                        placeholder="PIN Code"
                                        value={customer.shippingPinCode || ''}
                                        onChange={(e) => handleFieldChange('shippingPinCode', e.target.value)}
                                        disabled={customer.sameAsBilling}
                                        maxLength={6}
                                        className={`w-full px-3 py-2 border ${errors.shippingPinCode ? 'border-red-500' : 'border-gray-300'} rounded-lg text-sm focus:border-blue-500 outline-none disabled:bg-gray-50`}
                                    />
                                    {errors.shippingPinCode && <p className="text-xs text-red-500 mt-1">{errors.shippingPinCode}</p>}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Transport & Order Details */}
                    <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
                        <h3 className="text-sm font-bold text-gray-700 mb-3">Transport & Order Details (Optional)</h3>
                        <div className="grid grid-cols-3 gap-4">
                            <input
                                type="text"
                                placeholder="PO Number"
                                value={customer.poNumber || ''}
                                onChange={(e) => handleFieldChange('poNumber', e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 outline-none bg-white"
                            />
                            <input
                                type="text"
                                placeholder="Vehicle Number"
                                value={customer.vehicleNumber || ''}
                                onChange={(e) => handleFieldChange('vehicleNumber', e.target.value.toUpperCase())}
                                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 outline-none bg-white"
                            />
                            <select
                                value={customer.transportMode || 'Road'}
                                onChange={(e) => handleFieldChange('transportMode', e.target.value)}
                                className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:border-blue-500 outline-none bg-white"
                            >
                                <option>Road</option>
                                <option>Rail</option>
                                <option>Air</option>
                                <option>Ship</option>
                            </select>
                        </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex justify-between items-center pt-4 border-t border-gray-200">
                        <button
                            onClick={() => onCustomerChange({ name: '', isWalkin: false })}
                            className="px-4 py-2 text-gray-600 hover:text-gray-800 font-medium text-sm"
                        >
                            Cancel
                        </button>
                        <div className="flex gap-3">
                            <button className="px-6 py-2 border border-gray-300 rounded-lg text-gray-700 font-medium text-sm hover:bg-gray-50">
                                Save as Draft
                            </button>
                            <Button
                                onClick={handleNext}
                                className="px-8 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg shadow-md transition-all flex items-center gap-2"
                            >
                                Save & Continue <span>→</span>
                            </Button>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
