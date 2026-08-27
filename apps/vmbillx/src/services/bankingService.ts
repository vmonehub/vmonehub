import { api } from './api';

export interface BankAccount {
    id: string;
    code: string;
    name: string;
    openingBalance: number;
    isBankAccount: boolean;
}

export interface BankTransaction {
    id: string;
    accountId: string;
    txnDate: string;
    direction: 'DEBIT' | 'CREDIT';
    amount: number;
    reference?: string;
    narration?: string;
    matchedJournalLineId?: string;
    matchedJournalLine?: any;
    matches?: any[];
    suggestion?: any;
}

export const bankingService = {
    getAccounts: async (): Promise<BankAccount[]> => {
        try {
            return await api.get('/banking/accounts');
        } catch (error) {
            console.warn('Banking API not available, returning mock data.');
            return [];
        }
    },

    getTransactions: async (accountId: string, reconciled?: boolean): Promise<BankTransaction[]> => {
        try {
            return await api.get(`/banking/transactions/${accountId}`, {
                reconciled: reconciled !== undefined ? String(reconciled) : undefined
            });
        } catch (error) {
            return [];
        }
    },

    getPotentialMatches: async (entryId: string) => {
        return api.get(`/banking/potential-matches/${entryId}`);
    },

    reconcile: async (entryId: string, journalLineId: string) => {
        return api.post('/banking/reconcile', {
            entryId,
            journalLineId
        });
    },

    uploadStatement: async (accountId: string, file: File) => {
        const formData = new FormData();
        formData.append('file', file);
        return api.post(`/banking/upload/${accountId}`, formData);
    }
};
