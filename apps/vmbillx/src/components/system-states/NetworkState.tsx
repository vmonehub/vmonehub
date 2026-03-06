import React from 'react';
import { WifiOff } from 'lucide-react';

interface NetworkStateProps {
    title?: string;
    message?: string;
}

export const NetworkState: React.FC<NetworkStateProps> = ({
    title = "No Internet Connection",
    message = "Please check your network and try again."
}) => {
    return (
        <div className="network-state">
            <div className="text-red-500 mb-4">
                <WifiOff size={48} />
            </div>
            <img src="/assets/network.svg" className="network-image" alt="Network" />
            <h3>{title}</h3>
            <p>{message}</p>
        </div>
    );
};

export default NetworkState;
