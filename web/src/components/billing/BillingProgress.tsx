import React from 'react';
import { BillingStep } from './types';

interface BillingProgressProps {
    currentStep: BillingStep;
}

const STEPS = [
    { number: 1, label: 'CUSTOMER' },
    { number: 2, label: 'ITEMS' },
    { number: 3, label: 'FINALIZE' }
];

export function BillingProgress({ currentStep }: BillingProgressProps) {
    const getSubtext = () => {
        switch (currentStep) {
            case 1: return 'SELECT & VERIFY CUSTOMER';
            case 2: return 'ADD LINE ITEMS';
            case 3: return 'FINALIZE & GENERATE';
            default: return '';
        }
    };

    return (
        <div className="w-full bg-[var(--bg-primary)] border-b border-[var(--card-border)] px-8 py-5">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between max-w-[1600px] mx-auto gap-4">
                {/* Left Breadcrumb */}
                <div className="flex items-center gap-2 text-[10px] font-bold tracking-widest text-[var(--text-muted)] uppercase">
                    <span>Invoicing</span>
                    <span className="text-[var(--card-border)]">/</span>
                    <span className="text-[var(--text-primary)]">{getSubtext()}</span>
                </div>

                {/* Right Progress Steps */}
                <div className="w-full md:w-auto overflow-x-auto pb-2 md:pb-0 no-scrollbar">
                    <div className="flex items-center gap-8 min-w-max">
                        {STEPS.map((step, index) => (
                            <div key={step.number} className="flex items-center">
                                <div className="flex items-center gap-3">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs transition-all ${step.number === currentStep
                                        ? 'bg-[var(--primary)] text-white shadow-lg'
                                        : step.number < currentStep
                                            ? 'bg-[var(--primary)] text-white'
                                            : 'bg-[var(--card-border)] text-[var(--text-muted)]'
                                        }`}>
                                        {step.number < currentStep ? '✓' : step.number}
                                    </div>
                                    <span className={`text-[10px] font-bold tracking-widest uppercase ${step.number === currentStep
                                        ? 'text-[var(--text-primary)]'
                                        : 'text-[var(--text-muted)]'
                                        }`}>
                                        {step.label}
                                    </span>
                                </div>
                                {index < STEPS.length - 1 && (
                                    <div className="ml-8 w-12 h-[1px] bg-[var(--card-border)]" />
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
}
