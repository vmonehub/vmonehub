'use client';

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { NetworkState } from '@/components/system-states/NetworkState';
import { ErrorState } from '@/components/system-states/ErrorState';

type SystemState = 'NORMAL' | 'EMPTY' | 'ERROR' | 'OFFLINE';

export interface SystemStateContextType {
    state: SystemState;
    showEmptyState: () => void;
    showServerError: (message?: string) => void;
    showNetworkError: (message?: string) => void;
    hideNetworkError: () => void;
    resetState: () => void;
    errorConfig: { title?: string; message?: string };
    sidebarExpanded: boolean;
    toggleSidebar: () => void;
    closeSidebar: () => void;
}

const SystemStateContext = createContext<SystemStateContextType | undefined>(undefined);

export const SystemStateProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [state, setState] = useState<SystemState>('NORMAL');
    const [sidebarExpanded, setSidebarExpanded] = useState(true);
    const [errorConfig, setErrorConfig] = useState({ title: '', message: '' });
    const [networkConfig, setNetworkConfig] = useState({
        title: 'No Internet Connection',
        message: 'Please check your network and try again.',
    });

    useEffect(() => {
        const handleOnline = () => setState(prev => prev === 'OFFLINE' ? 'NORMAL' : prev);
        const handleOffline = () => setState('OFFLINE');

        window.addEventListener('online', handleOnline);
        window.addEventListener('offline', handleOffline);

        if (!navigator.onLine) setState('OFFLINE');

        return () => {
            window.removeEventListener('online', handleOnline);
            window.removeEventListener('offline', handleOffline);
        };
    }, []);

    useEffect(() => {
        const handleAppOffline = (event: Event) => {
            const customEvent = event as CustomEvent<{ message?: string; title?: string }>;
            setNetworkConfig({
                title: customEvent.detail?.title || 'No Internet Connection',
                message:
                    customEvent.detail?.message ||
                    'Internet is not available or server is unreachable. Please try again.',
            });
            setState('OFFLINE');
        };

        const handleAppOnline = () => {
            setState((prev) => (prev === 'OFFLINE' ? 'NORMAL' : prev));
        };

        window.addEventListener('app:network-offline', handleAppOffline as EventListener);
        window.addEventListener('app:network-online', handleAppOnline);
        return () => {
            window.removeEventListener('app:network-offline', handleAppOffline as EventListener);
            window.removeEventListener('app:network-online', handleAppOnline);
        };
    }, []);

    const showEmptyState = useCallback(() => setState('EMPTY'), []);

    const showServerError = useCallback((message?: string) => {
        setState('ERROR');
        if (message) setErrorConfig({ title: 'Something went wrong', message });
    }, []);

    const showNetworkError = useCallback((message?: string) => {
        if (message) {
            setNetworkConfig((prev) => ({ ...prev, message }));
        }
        setState('OFFLINE');
    }, []);
    const hideNetworkError = useCallback(() => setState('NORMAL'), []);
    const resetState = useCallback(() => setState('NORMAL'), []);
    const toggleSidebar = useCallback(() => setSidebarExpanded(prev => !prev), []);
    const closeSidebar = useCallback(() => setSidebarExpanded(false), []);

    const contextValue = React.useMemo(() => ({
        state,
        showEmptyState,
        showServerError,
        showNetworkError,
        hideNetworkError,
        resetState,
        errorConfig,
        sidebarExpanded,
        toggleSidebar,
        closeSidebar
    }), [state, showEmptyState, showServerError, showNetworkError, hideNetworkError, resetState, errorConfig, sidebarExpanded, toggleSidebar, closeSidebar]);

    return (
        <SystemStateContext.Provider value={contextValue}>
            {state === 'OFFLINE' && (
                <div className="fixed inset-0 z-[9999] bg-black/60 backdrop-blur-md flex items-center justify-center p-4">
                    <div className="max-w-md w-full bg-background dark:bg-slate-900 rounded-2xl shadow-2xl overflow-hidden">
                        <NetworkState title={networkConfig.title} message={networkConfig.message} />
                    </div>
                </div>
            )}
            {children}
        </SystemStateContext.Provider>
    );
};

export const useSystemState = () => {
    const context = useContext(SystemStateContext);
    if (context === undefined) {
        throw new Error('useSystemState must be used within a SystemStateProvider');
    }
    return context;
};
