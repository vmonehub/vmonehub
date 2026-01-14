'use client';
import { useState } from 'react';
import { SettingsSidebar } from './components/SettingsSidebar';
import { SettingsContent, SectionConfig } from './components/SettingsContent';

// --- CONFIGURATION SCHEMA (The Brain of the Admin) ---
const SECTIONS: { id: string; label: string; config: SectionConfig }[] = [
    {
        id: 'general',
        label: '1. Platform Core',
        config: {
            id: 'general',
            title: 'Platform Configuration',
            description: 'Core settings that apply globally to all tenants.',
            fields: [
                { type: 'text', key: 'platformName', label: 'Platform Name', placeholder: 'VMark Ledger' },
                { type: 'email', key: 'supportEmail', label: 'Support Email', description: 'Address for system notifications.' },
                { type: 'select', key: 'timezone', label: 'Timezone', options: ['Asia/Kolkata (IST)', 'UTC'] },
                { type: 'select', key: 'currency', label: 'Currency', options: ['INR (₹)', 'USD ($)'] },
                { type: 'boolean', key: 'maintenanceMode', label: 'Maintenance Mode', description: 'Prevents non-admin logins.' }
            ]
        }
    },
    {
        id: 'features',
        label: '3. Global Module Registry',
        config: {
            id: 'features',
            title: 'Global Feature Master Switches',
            description: 'MASTER CONTROL: Modules disabled here are hidden from the entire platform. Usage: Turn ON here to make available for Plans/Tenants.',
            fields: [
                { type: 'boolean', key: 'inventory', label: 'Inventory Management', description: 'Master Switch: Stock tracking, batches, expiry.' },
                { type: 'boolean', key: 'pos', label: 'Point of Sale (POS)', description: 'Master Switch: Billing interface.' },
                { type: 'boolean', key: 'whatsapp', label: 'WhatsApp Integration', description: 'Master Switch: Messaging API connectors.' },
                { type: 'boolean', key: 'loyalty', label: 'Loyalty Program', description: 'Master Switch: Points system.' },
                { type: 'boolean', key: 'gst', label: 'GST Compliance', description: 'Master Switch: India Tax logic.' }
            ]
        }
    },
    {
        id: 'pricing',
        label: '4. Plans & Pricing',
        config: {
            id: 'pricing',
            title: 'Subscription Plans (Tenant Provisioning)',
            description: 'Define which Features (enabled above) are available in each Plan.',
            fields: [
                { type: 'json', key: 'plans', label: 'Plan & Feature Definitions', height: 'h-64', description: 'Define Plan Name, Price, and Features array.' }
            ]
        }
    },
    {
        id: 'business',
        label: '2. Business Types',
        config: {
            id: 'business',
            title: 'Business Type Defaults',
            description: 'Default module configurations for different industries.',
            fields: [
                { type: 'json', key: 'types', label: 'Industry Templates', height: 'h-64', description: 'JSON definition of retail, service, pharmacy defaults.' }
            ]
        }
    },
    {
        id: 'taxes',
        label: '7. Tax & GST',
        config: {
            id: 'taxes',
            title: 'Tax Configuration',
            description: 'Manage GST slabs and tax rules.',
            fields: [
                { type: 'boolean', key: 'gstEnabled', label: 'Enable GST System', description: 'Globally enable India GST logic.' },
                { type: 'json', key: 'taxSlabs', label: 'Default Tax Slabs', description: 'Common tax rates (5%, 12%, 18%, 28%).' },
            ]
        }
    },
    {
        id: 'security',
        label: '12. Security',
        config: {
            id: 'security',
            title: 'Security & Compliance',
            description: 'Password policies and access control.',
            fields: [
                { type: 'boolean', key: 'force2fa', label: 'Force 2FA for Admins', description: 'Require OTP for all admin actions.' },
                { type: 'text', key: 'passwordPolicy', label: 'Min Password Length', placeholder: '8' },
                { type: 'boolean', key: 'auditLog', label: 'Detailed Audit Logging', description: 'Log every data mutation.' }
            ]
        }
    }
];

const MOCK_DATA: Record<string, any> = {
    general: {
        platformName: 'VMark Ledger',
        supportEmail: 'admin@vmark.in',
        timezone: 'Asia/Kolkata (IST)',
        currency: 'INR (₹)',
        maintenanceMode: false
    },
    features: {
        inventory: true,
        pos: true,
        whatsapp: true,
        loyalty: false,
        gst: true
    },
    pricing: {
        plans: [
            {
                name: 'Starter',
                price: 499,
                interval: 'month',
                features: ['pos', 'gst'] // Only basic features
            },
            {
                name: 'Growth',
                price: 999,
                interval: 'month',
                features: ['pos', 'gst', 'inventory', 'whatsapp'] // All features
            }
        ]
    },
    business: {
        types: [
            { id: 'retail', name: 'Retail Store', defaultFeatures: ['inventory', 'gst', 'pos'] },
            { id: 'service', name: 'Service Business', defaultFeatures: ['pos', 'gst'] }, // No inventory
            { id: 'pharmacy', name: 'Pharmacy', defaultFeatures: ['inventory', 'gst', 'pos', 'expiry_tracking'] }
        ]
    },
    taxes: {
        gstEnabled: true,
        taxSlabs: [0, 5, 12, 18, 28]
    },
    security: {
        force2fa: true,
        passwordPolicy: '10',
        auditLog: true
    }
};

export default function SettingsPage() {
    const [activeSection, setActiveSection] = useState('general');

    const activeConfig = SECTIONS.find(s => s.id === activeSection)?.config;
    const activeData = MOCK_DATA[activeSection] || {};

    return (
        <div className="h-[calc(100vh-100px)] flex gap-6">
            {/* Left Sidebar */}
            <div className="w-64 shrink-0">
                <SettingsSidebar
                    activeSection={activeSection}
                    setActiveSection={setActiveSection}
                    sections={SECTIONS.map(s => ({ id: s.id, label: s.label }))}
                />
            </div>

            {/* Main Content Area */}
            <div className="flex-1 overflow-y-auto pr-2">
                {activeConfig ? (
                    <SettingsContent
                        key={activeSection}
                        config={activeConfig}
                        data={activeData}
                        onSave={(d) => console.log('Saving', d)}
                    />
                ) : (
                    <div className="text-slate-400">Select a section</div>
                )}
            </div>
        </div>
    );
}
