import { useState, useCallback, useEffect } from 'react';
import { BillingState, Customer, CartItem, Product, TransportDetails, BillingTotals, BillingStep } from '../components/billing/types';
import { useShop } from '@/context/ShopContext';

const EMPTY_CUSTOMER: Customer = {
    name: '',
    phone: '',
    email: '',
    address: '',
    gstin: ''
};

const EMPTY_TRANSPORT: TransportDetails = {
    poNumber: '',
    vehicleNumber: '',
    placeOfSupply: '33 - Tamil Nadu',
    transportMode: 'Road'
};

export function useBillingState() {
    const { shopDetails } = useShop();
    const gstMode = shopDetails.gstMode || 'exclusive';

    // State
    const [currentStep, setCurrentStep] = useState<BillingStep>(1);
    const [customer, setCustomer] = useState<Customer>(EMPTY_CUSTOMER);
    const [cart, setCart] = useState<CartItem[]>([]);
    const [paymentMode, setPaymentMode] = useState('Cash');
    const [partialAmount, setPartialAmount] = useState('');
    const [transportDetails, setTransportDetails] = useState<TransportDetails>(EMPTY_TRANSPORT);
    const [invoiceId, setInvoiceId] = useState<string>('');

    // Generate invoice ID on mount
    useEffect(() => {
        setInvoiceId(`INV-${Math.floor(Math.random() * 10000)}`);
    }, []);

    // Cart operations
    const addToCart = useCallback(async (product: Product, gstRate: number) => {
        setCart(prev => {
            const existing = prev.find(p => p.id === product.id);
            if (existing) {
                return prev.map(p => p.id === product.id ? { ...p, qty: p.qty + 1 } : p);
            }
            return [...prev, { ...product, gstRate, qty: 1 }];
        });
    }, []);

    const updateQty = useCallback((id: string | number, newQty: number) => {
        setCart(prev => prev.map(item =>
            item.id === id ? { ...item, qty: Math.max(1, newQty) } : item
        ));
    }, []);

    const updatePrice = useCallback((id: string | number, newPrice: number) => {
        setCart(prev => prev.map(item =>
            item.id === id ? { ...item, price: newPrice } : item
        ));
    }, []);

    const removeItem = useCallback((id: string | number) => {
        setCart(prev => prev.filter(item => item.id !== id));
    }, []);

    const clearCart = useCallback(() => {
        setCart([]);
    }, []);

    // Calculate totals
    const calculateTotals = useCallback((): BillingTotals => {
        let subtotal = 0;
        let totalTax = 0;
        let grandTotal = 0;

        if (gstMode === 'exclusive') {
            // GST Exclusive: Tax is added on top of price
            cart.forEach(item => {
                const lineTotal = item.price * item.qty;
                const taxAmount = (lineTotal * item.gstRate) / 100;
                subtotal += lineTotal;
                totalTax += taxAmount;
            });
            grandTotal = subtotal + totalTax;
        } else {
            // GST Inclusive: Price already includes tax
            cart.forEach(item => {
                const lineTotal = item.price * item.qty;
                const taxAmount = (lineTotal * item.gstRate) / (100 + item.gstRate);
                totalTax += taxAmount;
                grandTotal += lineTotal;
            });
            subtotal = grandTotal - totalTax;
        }

        return {
            subtotal,
            totalTax,
            grandTotal,
            count: cart.reduce((acc, item) => acc + item.qty, 0)
        };
    }, [cart, gstMode]);

    // Navigation
    const goToStep = useCallback((step: BillingStep) => {
        setCurrentStep(step);
    }, []);

    const nextStep = useCallback(() => {
        if (currentStep < 5) {
            setCurrentStep((currentStep + 1) as BillingStep);
        }
    }, [currentStep]);

    const prevStep = useCallback(() => {
        if (currentStep > 1) {
            setCurrentStep((currentStep - 1) as BillingStep);
        }
    }, [currentStep]);

    // Reset all state
    const resetBilling = useCallback(() => {
        setCurrentStep(1);
        setCustomer(EMPTY_CUSTOMER);
        setCart([]);
        setPaymentMode('Cash');
        setPartialAmount('');
        setTransportDetails(EMPTY_TRANSPORT);
        setInvoiceId(`INV-${Math.floor(Math.random() * 10000)}`);
    }, []);

    return {
        // State
        currentStep,
        customer,
        cart,
        paymentMode,
        partialAmount,
        transportDetails,
        invoiceId,
        gstMode,

        // Setters
        setCustomer,
        setPaymentMode,
        setPartialAmount,
        setTransportDetails,

        // Cart operations
        addToCart,
        updateQty,
        updatePrice,
        removeItem,
        clearCart,

        // Computed
        totals: calculateTotals(),

        // Navigation
        goToStep,
        nextStep,
        prevStep,
        resetBilling
    };
}
