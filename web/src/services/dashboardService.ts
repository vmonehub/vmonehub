const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

const getToken = () => localStorage.getItem('token');

export const DashboardService = {
    async getMetrics(startDate?: string, endDate?: string) {
        const token = getToken();
        if (!token) return null;
        try {
            const query = new URLSearchParams({ startDate: startDate || '', endDate: endDate || '' }).toString();
            const res = await fetch(`${API_URL}/reports/dashboard?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
            return null;
        } catch (e) {
            console.error("Dashboard Service Error:", e);
            return null;
        }
    },

    async getSalesTrend(startDate?: string, endDate?: string) {
        const token = getToken();
        if (!token) return [];
        try {
            const query = new URLSearchParams({ startDate: startDate || '', endDate: endDate || '' }).toString();
            const res = await fetch(`${API_URL}/reports/sales?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
        } catch (e) { console.error(e); }

        // Mock fallback if API fails or returns empty (for dev)
        return Array.from({ length: 7 }, (_, i) => {
            const d = new Date();
            d.setDate(d.getDate() - (6 - i));
            return {
                date: d.toISOString(),
                amount: Math.floor(Math.random() * 10000) + 2000,
                invoices: Math.floor(Math.random() * 10) + 1
            };
        });
    },

    async getCategorySales(startDate?: string, endDate?: string) {
        // Mocking for now as endpoint needs confirmation
        return [
            { category: 'Steel', sales: 45000 },
            { category: 'Cement', sales: 32000 },
            { category: 'Paints', sales: 28000 },
            { category: 'Hardware', sales: 15000 },
            { category: 'Others', sales: 8000 }
        ];
    },

    async getProductPerformance(startDate?: string, endDate?: string) {
        // Mocking for now
        return [
            { name: 'UltraTech 53', quantity: 120, sales: 48000 },
            { name: 'Tata Steel 8mm', quantity: 80, sales: 32000 },
            { name: 'Dr.Fixit 1L', quantity: 45, sales: 15000 },
            { name: 'Asian Paints White', quantity: 30, sales: 12000 },
            { name: 'PVC Pipe 4inch', quantity: 25, sales: 10000 },
        ];
    },

    async getPaymentSplit(startDate?: string, endDate?: string) {
        // Mocking
        return [
            { name: 'Cash', value: 40000 },
            { name: 'UPI', value: 35000 },
            { name: 'Credit', value: 15000 },
            { name: 'Bank', value: 10000 },
        ];
    },

    async getGSTSummary(startDate?: string, endDate?: string) {
        // Mocking
        return [
            { month: 'Jan', cgst: 4000, sgst: 4000, igst: 2000 },
            { month: 'Feb', cgst: 3500, sgst: 3500, igst: 1500 },
            { month: 'Mar', cgst: 5000, sgst: 5000, igst: 3000 },
        ];
    }
};
