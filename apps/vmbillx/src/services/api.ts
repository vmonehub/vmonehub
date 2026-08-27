const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api';

const getToken = () => typeof window !== 'undefined' ? localStorage.getItem('token') : null;

async function request(path: string, options: RequestInit = {}) {
    const token = getToken();
    const headers = new Headers(options.headers);
    if (token) {
        headers.set('Authorization', `Bearer ${token}`);
    }

    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers,
    });

    if (!response.ok) {
        let errorData;
        try {
            errorData = await response.json();
        } catch (e) {
            errorData = { message: response.statusText };
        }
        throw new Error(errorData.message || 'API request failed');
    }

    if (response.status === 204) return null;
    return response.json();
}

export const api = {
    get: (path: string, params?: Record<string, any>) => {
        const url = params 
            ? `${path}?${new URLSearchParams(params).toString()}` 
            : path;
        return request(url, { method: 'GET' });
    },
    post: (path: string, data?: any, options: Partial<RequestInit> = {}) => {
        const isFormData = data instanceof FormData;
        const body = isFormData ? data : JSON.stringify(data);
        const headers = new Headers(options.headers);
        if (!isFormData) {
            headers.set('Content-Type', 'application/json');
        }
        return request(path, { 
            method: 'POST', 
            body, 
            ...options,
            headers
        });
    },
    put: (path: string, data?: any) => {
        return request(path, { 
            method: 'PUT', 
            body: JSON.stringify(data),
            headers: { 'Content-Type': 'application/json' }
        });
    },
    delete: (path: string) => {
        return request(path, { method: 'DELETE' });
    }
};
