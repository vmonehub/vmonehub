import React from 'react';
import { BillingStep } from './types';

interface BillingProgressProps {
    currentStep: BillingStep;
}

const STEPS = [
    { number: 1, label: 'Customer Details' },
    { number: 2, label: 'Select Items' },
    { number: 3, label: 'Review Order' },
    { number: 4, label: 'Confirmation' }
];

export function BillingProgress({ currentStep }: BillingProgressProps) {
    return (
        <div className="w-full bg-[var(--card-bg)] border-b border-[var(--border-primary)] px-4 py-3">
            <div className="flex items-center justify-between max-w-4xl mx-auto">
                {STEPS.map((step, index) => (
                    <React.Fragment key={step.number}>
                        {/* Step Circle */}
                        <div className="flex flex-col items-center">
                            <div
                                className={`w-8 h-8 md:w-10 md:h-10 rounded-full flex items-center justify-center font-bold text-sm md:text-base transition-all ${step.number === currentStep
                                    ? 'bg-[var(--stepper-active)] text-black scale-110 shadow-[0_0_10px_rgba(59,255,157,0.5)]'
                                    : step.number < currentStep
                                        ? 'bg-[var(--stepper-active)] text-black'
                                        : 'bg-[var(--stepper-inactive)] text-[var(--text-muted)]'
                                    }`}
                            >
                                {step.number < currentStep ? '✓' : step.number}
                            </div>
                            <span
                                className={`text-xs mt-1 font-medium ${step.number === currentStep
                                    ? 'text-[var(--stepper-active)]'
                                    : step.number < currentStep
                                        ? 'text-[var(--stepper-active)]'
                                        : 'text-[var(--text-muted)]'
                                    }`}
                            >
                                {step.label}
                            </span>
                        </div>

                        {/* Connector Line */}
                        {index < STEPS.length - 1 && (
                            <div className="flex-1 h-1 mx-2 rounded">
                                <div
                                    className={`h-full rounded transition-all ${step.number < currentStep ? 'bg-[var(--stepper-active)]' : 'bg-[var(--stepper-line)]'
                                        }`}
                                />
                            </div>
                        )}
                    </React.Fragment>
                ))}
            </div>
        </div>
    );
}
