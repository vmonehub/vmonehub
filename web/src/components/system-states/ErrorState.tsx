import React from 'react';
import { Button } from '@/components/ui/Button';
import { RefreshCw } from 'lucide-react';

interface ErrorStateProps {
    title?: string;
    message?: string;
    onRetry?: () => void;
}

export const ErrorState: React.FC<ErrorStateProps> = ({
    title = "Something went wrong",
    message = "Please try again later.",
    onRetry
}) => {
    return (
        <div className="error-state">
            <img src="/assets/error.svg" className="error-image" alt="Error" />
            <h3>{title}</h3>
            <p>{message}</p>
            {onRetry && (
                <Button
                    variant="cosmos"
                    onClick={onRetry}
                    leftIcon={<RefreshCw size={16} />}
                >
                    Try Again
                </Button>
            )}
        </div>
    );
};

export default ErrorState;
