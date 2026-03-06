'use client';

import { Lock } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useRouter } from 'next/navigation';

interface ModuleLockedStateProps {
    moduleName: string;
    reason: string;
}

export function ModuleLockedState({ moduleName, reason }: ModuleLockedStateProps) {
    const router = useRouter();

    return (
        <div className="flex h-full min-h-[320px] items-center justify-center p-6">
            <div className="w-full max-w-xl rounded-2xl border border-amber-400/40 bg-amber-500/10 p-6 text-center">
                <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-amber-500/20 text-amber-700">
                    <Lock size={22} />
                </div>
                <h2 className="text-xl font-bold text-[var(--text-primary)]">{moduleName} is locked</h2>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">{reason}</p>
                <div className="mt-5">
                    <Button variant="cosmos" onClick={() => router.push('/portal/subscription')}>
                        Upgrade Plan
                    </Button>
                </div>
            </div>
        </div>
    );
}
