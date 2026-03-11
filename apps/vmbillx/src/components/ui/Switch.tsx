import React from 'react';
import styles from './Switch.module.css';

interface SwitchProps {
    checked: boolean;
    onChange: (checked: boolean) => void;
    ariaLabel: string;
    disabled?: boolean;
    size?: 'sm' | 'md';
    tone?: 'primary' | 'danger';
    className?: string;
}

type SwitchCssVariables = React.CSSProperties & {
    '--switch-width'?: string;
    '--switch-height'?: string;
    '--circle-diameter'?: string;
    '--switch-checked-bg'?: string;
};

export function Switch({
    checked,
    onChange,
    ariaLabel,
    disabled = false,
    size = 'md',
    tone = 'primary',
    className = '',
}: SwitchProps) {
    const isSmall = size === 'sm';
    const checkedColor = tone === 'danger' ? 'rgb(220, 38, 38)' : 'rgb(20, 184, 166)';

    const cssVars: SwitchCssVariables = {
        '--switch-width': isSmall ? '38px' : '46px',
        '--switch-height': isSmall ? '20px' : '24px',
        '--circle-diameter': isSmall ? '14px' : '18px',
        '--switch-checked-bg': checkedColor,
    };

    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={ariaLabel}
            disabled={disabled}
            onClick={() => !disabled && onChange(!checked)}
            className={`${styles.switch} ${checked ? styles.checked : ''} ${disabled ? styles.disabled : ''} ${className}`.trim()}
            style={cssVars}
        >
            <span
                className={styles.slider}
                aria-hidden="true"
            >
                <span className={styles.effect} />
                <span className={styles.circle} />
            </span>
        </button>
    );
}
