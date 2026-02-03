'use client';
import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/Button';
import SalesStatusBadge from '@/components/sales/SalesStatusBadge';
import AddressForm from '@/components/forms/AddressForm';

type SalesStatus = 'ACTIVE' | 'INACTIVE' | 'REMOVED';

interface SalesExecutive {
    id: string;
    name: string;
    status: SalesStatus;
    totalEarnings: number;
    pendingPayout: number;
    user: {
        email: string;
        phone: string;
    };
    _count?: {
        activations: number;
        commissions: number;
    };
}

export default function SalesExecutivesPage() {
    const [executives, setExecutives] = useState<SalesExecutive[]>([]);
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [loading, setLoading] = useState(true);
    const [formData, setFormData] = useState({
        name: '',
        email: '',
        phone: '',
        password: '',
        street: '',
        location: '',
        state: '',
        pincode: '',
        profileImage: ''
    });
    const [states, setStates] = useState<any[]>([]);
    const [cities, setCities] = useState<string[]>([]);
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [imagePreview, setImagePreview] = useState<string>('');

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    useEffect(() => {
        fetchExecutives();
        fetchStates();
    }, []);

    const fetchStates = async () => {
        try {
            const res = await fetch(`${API_URL}/sales/states`);
            const data = await res.json();
            // Ensure data is an array
            if (Array.isArray(data)) {
                setStates(data);
            } else {
                console.error('States API returned non-array:', data);
                setStates([]);
            }
        } catch (error) {
            console.error('Failed to fetch states:', error);
            setStates([]);
        }
    };

    const handleStateChange = async (stateCode: string) => {
        setFormData({ ...formData, state: stateCode, location: '' });
        if (stateCode) {
            try {
                const res = await fetch(`${API_URL}/sales/cities/${stateCode}`);
                const data = await res.json();
                setCities(data.cities || []);
            } catch (error) {
                console.error('Failed to fetch cities:', error);
                setCities([]);
            }
        } else {
            setCities([]);
        }
    };

    const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            // Validate file size (5MB limit)
            if (file.size > 5 * 1024 * 1024) {
                alert('Image size must be less than 5MB');
                return;
            }

            // Validate file type
            if (!file.type.match(/image\/(jpg|jpeg|png|gif|webp)/)) {
                alert('Only JPG, PNG, GIF, and WebP images are allowed');
                return;
            }

            setImageFile(file);

            // Create preview
            const reader = new FileReader();
            reader.onloadend = () => {
                setImagePreview(reader.result as string);
            };
            reader.readAsDataURL(file);
        }
    };

    // Helper function to format file size
    const formatFileSize = (bytes: number): string => {
        if (bytes < 1024) return bytes + ' B';
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' KB';
        return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
    };

    const fetchExecutives = async () => {
        try {
            const res = await fetch(`${API_URL}/sales/executives`);
            const data = await res.json();
            setExecutives(data);
        } catch (error) {
            console.error('Failed to fetch executives:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            const res = await fetch(`${API_URL}/sales/executive`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });

            if (res.ok) {
                alert('Sales executive created successfully!');
                setShowCreateForm(false);
                setFormData({ name: '', email: '', phone: '', password: '', street: '', location: '', state: '', pincode: '', profileImage: '' });
                fetchExecutives();
            } else {
                const error = await res.json();
                alert(`Error: ${error.message}`);
            }
        } catch (error) {
            console.error('Failed to create executive:', error);
            alert('Failed to create sales executive');
        }
    };

    const updateStatus = async (id: string, status: SalesStatus, reason?: string) => {
        const user = JSON.parse(localStorage.getItem('user') || '{}');

        try {
            const res = await fetch(`${API_URL}/sales/executive/${id}/status`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    status,
                    adminId: user.id,
                    reason
                })
            });

            if (res.ok) {
                alert(`Status updated to ${status}`);
                fetchExecutives();
            } else {
                alert('Failed to update status');
            }
        } catch (error) {
            console.error('Failed to update status:', error);
            alert('Failed to update status');
        }
    };

    const handleStatusChange = (exec: SalesExecutive, newStatus: SalesStatus) => {
        let reason: string | undefined;

        if (newStatus !== 'ACTIVE') {
            const promptResult = prompt(`Reason for ${newStatus === 'INACTIVE' ? 'deactivating' : 'removing'} ${exec.name}:`);
            if (!promptResult) {
                alert('Reason is required');
                return;
            }
            reason = promptResult;
        }

        updateStatus(exec.id, newStatus, reason);
    };

    if (loading) {
        return (
            <div className="flex justify-center items-center h-64">
                <div style={{ color: 'var(--text-secondary)' }}>Loading...</div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Responsive Header - accounts for hamburger menu on mobile */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-14 pl-16 md:pt-0 md:pl-0">
                <div>
                    <h1 className="text-responsive-2xl font-bold" style={{ color: 'var(--primary)' }}>
                        Sales Executives
                    </h1>
                    <p className="text-responsive-sm mt-1" style={{ color: 'var(--text-secondary)' }}>Manage your sales team</p>
                </div>
                <Button
                    variant="cosmos"
                    onClick={() => setShowCreateForm(!showCreateForm)}
                    className="w-full sm:w-auto tap-target"
                >
                    {showCreateForm ? 'Cancel' : '+ Add Sales Executive'}
                </Button>
            </div>

            {/* Create Form */}
            {showCreateForm && (
                <div className="rounded-lg p-6 border" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                    <h2 className="text-xl font-semibold mb-4" style={{ color: 'var(--text-primary)' }}>Create New Sales Executive</h2>
                    <form onSubmit={handleCreate} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm" style={{ color: 'var(--text-secondary)' }}>Name *</label>
                                <input
                                    type="text"
                                    required
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    className="w-full mt-1 rounded px-3 py-2 border outline-none focus:ring-2 focus:ring-emerald-500"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div>
                                <label className="text-sm" style={{ color: 'var(--text-secondary)' }}>Email *</label>
                                <input
                                    type="email"
                                    required
                                    value={formData.email}
                                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                    className="w-full mt-1 border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div>
                                <label className="text-sm" style={{ color: 'var(--text-secondary)' }}>Phone *</label>
                                <input
                                    type="tel"
                                    required
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    className="w-full mt-1 border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                            <div>
                                <label className="text-sm" style={{ color: 'var(--text-secondary)' }}>Password *</label>
                                <input
                                    type="password"
                                    required
                                    value={formData.password}
                                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                    className="w-full mt-1 border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                            </div>
                        </div>

                        {/* Address Section */}
                        <div className="pt-2">
                            <AddressForm
                                value={{
                                    street: formData.street,
                                    city: formData.location || '', // Map location to city
                                    state: formData.state,
                                    stateCode: '', // Not stored in formData currently, but needed for form
                                    pincode: formData.pincode,
                                    region: 'URBAN' // Default or ignored for sales exec
                                }}
                                onChange={(field, value) => {
                                    if (field === 'city') setFormData(prev => ({ ...prev, location: value }));
                                    else if (field === 'street') setFormData(prev => ({ ...prev, street: value }));
                                    else if (field === 'state') setFormData(prev => ({ ...prev, state: value }));
                                    else if (field === 'pincode') setFormData(prev => ({ ...prev, pincode: value }));
                                }}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="col-span-2">
                                <label className="text-sm" style={{ color: 'var(--text-secondary)' }}>Profile Image *</label>
                                <input
                                    type="file"
                                    required
                                    accept="image/*"
                                    capture="environment"
                                    onChange={handleImageChange}
                                    className="w-full mt-1 border rounded px-3 py-2 outline-none focus:ring-2 focus:ring-emerald-500 file:mr-4 file:py-2 file:px-4 file:rounded file:border-0 file:text-sm file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700"
                                    style={{ backgroundColor: 'var(--glass-bg)', borderColor: 'var(--glass-border)', color: 'var(--text-primary)' }}
                                />
                                <p className="text-xs mt-1" style={{ color: 'var(--text-muted)' }}>Upload from camera, gallery, or computer (Max: 5MB)</p>
                                {imageFile && (
                                    <div className="mt-2 text-sm text-emerald-400">
                                        📎 {imageFile.name} <span style={{ color: 'var(--text-muted)' }}>({formatFileSize(imageFile.size)})</span>
                                    </div>
                                )}
                                {imagePreview && (
                                    <div className="mt-3">
                                        <img
                                            src={imagePreview}
                                            alt="Preview"
                                            className="w-32 h-32 object-cover rounded-lg border"
                                            style={{ borderColor: 'var(--card-border)' }}
                                        />
                                    </div>
                                )}
                            </div>
                        </div>
                        <Button type="submit" variant="cosmos">Create Executive</Button>
                    </form>
                </div>
            )}

            {/* Executives List */}
            <div className="grid gap-4">
                {executives.filter(e => e.status !== 'REMOVED').map((exec) => (
                    <div
                        key={exec.id}
                        className="rounded-lg p-6 border transition-colors"
                        style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}
                    >
                        <div className="flex justify-between items-start">
                            <div className="flex-1">
                                <div className="flex items-center gap-3 mb-2">
                                    <h3 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>{exec.name}</h3>
                                    <SalesStatusBadge status={exec.status} />
                                </div>
                                <div className="space-y-1 text-sm" style={{ color: 'var(--text-secondary)' }}>
                                    <p>📧 {exec.user.email}</p>
                                    <p>📱 {exec.user.phone}</p>
                                </div>
                            </div>

                            <div className="flex flex-col items-end gap-2">
                                <div className="text-right">
                                    <p className="text-2xl font-bold" style={{ color: 'var(--color-success)' }}>
                                        ₹{Number(exec.totalEarnings).toLocaleString()}
                                    </p>
                                    <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Total Earnings</p>
                                </div>
                                {exec.pendingPayout > 0 && (
                                    <div className="text-right">
                                        <p className="text-lg font-semibold" style={{ color: 'var(--color-warning)' }}>
                                            ₹{Number(exec.pendingPayout).toLocaleString()}
                                        </p>
                                        <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Pending Payout</p>
                                    </div>
                                )}
                            </div>
                        </div>

                        {/* Stats */}
                        <div className="mt-4 pt-4 border-t flex gap-6" style={{ borderColor: 'var(--card-border)' }}>
                            <div>
                                <p className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{exec._count?.activations || 0}</p>
                                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Activations</p>
                            </div>
                            <div>
                                <p className="text-2xl font-bold" style={{ color: 'var(--text-primary)' }}>{exec._count?.commissions || 0}</p>
                                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Commissions</p>
                            </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="mt-4 flex gap-2">
                            {exec.status === 'ACTIVE' && (
                                <Button
                                    variant="cosmos"
                                    onClick={() => handleStatusChange(exec, 'INACTIVE')}
                                    className="bg-yellow-600 hover:bg-yellow-700"
                                >
                                    Deactivate
                                </Button>
                            )}
                            {exec.status === 'INACTIVE' && (
                                <>
                                    <Button
                                        variant="cosmos"
                                        onClick={() => handleStatusChange(exec, 'ACTIVE')}
                                        className="bg-emerald-600 hover:bg-emerald-700"
                                    >
                                        Activate
                                    </Button>
                                    <Button
                                        variant="cosmos"
                                        onClick={() => handleStatusChange(exec, 'REMOVED')}
                                        className="bg-red-600 hover:bg-red-700"
                                    >
                                        Remove
                                    </Button>
                                </>
                            )}
                        </div>
                    </div>
                ))}

                {executives.filter(e => e.status !== 'REMOVED').length === 0 && (
                    <div className="text-center py-12" style={{ color: 'var(--text-muted)' }}>
                        No sales executives found. Create one to get started.
                    </div>
                )}
            </div>

            {/* Removed Executives Link */}
            {executives.some(e => e.status === 'REMOVED') && (
                <div className="text-center pt-6 border-t" style={{ borderColor: 'var(--card-border)' }}>
                    <a
                        href="/admin/sales-execs/removed"
                        className="underline"
                        style={{ color: 'var(--primary)' }}
                    >
                        View Removed Sales Executives ({executives.filter(e => e.status === 'REMOVED').length})
                    </a>
                </div>
            )}
        </div>
    );
}
