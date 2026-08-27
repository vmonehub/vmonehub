const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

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
            // Note: Endpoint in controller is 'sales-trend'
            const res = await fetch(`${API_URL}/reports/sales-trend?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
        } catch (e) { console.error(e); }
        return [];
    },

    async getCategorySales(startDate?: string, endDate?: string) {
        const token = getToken();
        if (!token) return [];
        try {
            const query = new URLSearchParams({ startDate: startDate || '', endDate: endDate || '' }).toString();
            const res = await fetch(`${API_URL}/reports/category-sales?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
        } catch (e) {
            console.error(e);
        }
        return [];
    },

    async getProductPerformance(startDate?: string, endDate?: string) {
        const token = getToken();
        if (!token) return [];
        try {
            const query = new URLSearchParams({ startDate: startDate || '', endDate: endDate || '' }).toString();
            const res = await fetch(`${API_URL}/reports/product-performance?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
        } catch (e) { console.error(e); }
        return [];
    },

    async getPaymentSplit(startDate?: string, endDate?: string) {
        const token = getToken();
        if (!token) return [];
        try {
            const query = new URLSearchParams({ startDate: startDate || '', endDate: endDate || '' }).toString();
            const res = await fetch(`${API_URL}/reports/payment-split?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
        } catch (e) { console.error(e); }
        return [];
    },

    async getGSTSummary(startDate?: string, endDate?: string) {
        const token = getToken();
        if (!token) return [];
        try {
            const query = new URLSearchParams({ startDate: startDate || '', endDate: endDate || '' }).toString();
            // Endpoint is 'gst' in controller
            const res = await fetch(`${API_URL}/reports/gst?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) {
                const data = await res.json();
                return data.breakdown || (Array.isArray(data) ? data : []);
            }
        } catch (e) { console.error(e); }
        return [];
    },

    async getOutstandingAgeing() {
        const token = getToken();
        if (!token) return [];
        try {
            const res = await fetch(`${API_URL}/reports/outstanding-category`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
        } catch (e) { console.error(e); }
        return [];
    },

    async getExpenseStats(startDate?: string, endDate?: string) {
        const token = getToken();
        if (!token) return null;
        try {
            const query = new URLSearchParams({
                startDate: startDate || '',
                endDate: endDate || ''
            }).toString();
            const res = await fetch(`${API_URL}/expenses/stats?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
            return null;
        } catch (e) {
            console.error(e);
            return null;
        }
    },

    async getLowStockItems() {
        const token = getToken();
        if (!token) return [];
        try {
            const res = await fetch(`${API_URL}/items/low-stock`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (res.ok) return await res.json();
            return [];
        } catch (e) {
            console.error(e);
            return [];
        }
    },

    async getRecentInvoices(startDate?: string, endDate?: string) {
        const token = getToken();
        if (!token) return [];
        try {
            const query = new URLSearchParams({
                startDate: startDate || '',
                endDate: endDate || '',
            }).toString();
            const res = await fetch(`${API_URL}/reports/sales?${query}`, {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (!res.ok) return [];

            const data = await res.json();
            return Array.isArray(data) ? data.slice(0, 5) : [];
        } catch (e) {
            console.error(e);
            return [];
        }
    }
};
