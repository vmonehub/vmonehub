'use client';
import React from 'react';
import { Card, CardHeader } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { User, Users, Mail, Phone, MapPin, Shield, Clock, Settings, Activity, FileText, CheckCircle, Lock, Edit2, Save, Camera } from 'lucide-react';
import { CardGridSkeleton, Skeleton } from '@/components/common/Skeleton';

export default function SalesProfilePage() {
    const [profile, setProfile] = React.useState<any>(null);
    const [loading, setLoading] = React.useState(true);
    const [isEditing, setIsEditing] = React.useState(false);
    const [showPasswordModal, setShowPasswordModal] = React.useState(false);
    const [uploading, setUploading] = React.useState(false);
    const fileInputRef = React.useRef<HTMLInputElement>(null);

    // Form States
    const [formData, setFormData] = React.useState({
        name: '',
        email: '',
        phone: ''
    });

    const [passwordData, setPasswordData] = React.useState({
        newPassword: '',
        confirmPassword: ''
    });

    const [errors, setErrors] = React.useState<any>({});
    const [statusMessage, setStatusMessage] = React.useState(''); // success/error feedback

    const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

    const fetchProfile = async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) return;

            // Decode token
            const base64Url = token.split('.')[1];
            const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
            const jsonPayload = decodeURIComponent(atob(base64).split('').map((c) => {
                return '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2);
            }).join(''));
            const payload = JSON.parse(jsonPayload);
            const userId = payload.sub || payload.id;

            const res = await fetch(`${API_URL}/sales/${userId}/dashboard`, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (res.ok) {
                const data = await res.json();
                const userProfile = {
                    id: data.id, // Sales Executive ID
                    userId: data.userId, // User ID
                    name: data.name,
                    email: data.email || data.user?.email || 'N/A',
                    mobile: data.phone || data.user?.phone || 'N/A',
                    employeeId: data.employeeId || 'N/A',
                    region: data.location || 'Assigned Region',
                    profileImage: data.profileImage || null,
                    role: 'Sales Executive',
                    lastLogin: 'Session Active',
                    stats: {
                        onboarded: data.activations?.length || 0,
                        active: data.activations?.filter((act: any) => !act.tenant?.isTrial && act.tenant?.status === 'ACTIVE').length || 0,
                        trials: data.activations?.filter((act: any) => act.tenant?.isTrial).length || 0,
                        upgrades: 0
                    },
                    commissionRules: data.commissionRules || [],
                    recentActivity: data.activations?.slice(0, 5).map((act: any) => ({
                        id: act.id,
                        action: 'Activated Access',
                        target: act.tenant?.name || 'Unknown Tenant',
                        time: new Date(act.activatedAt).toLocaleDateString()
                    })) || []
                };
                setProfile(userProfile);
                setFormData({
                    name: userProfile.name,
                    email: userProfile.email,
                    phone: userProfile.mobile
                });
            }
        } catch (error) {
            console.error("Failed to fetch profile", error);
        } finally {
            setLoading(false);
        }
    };

    React.useEffect(() => {
        fetchProfile();
    }, []);

    const validateProfile = () => {
        const newErrors: any = {};
        if (!formData.name) newErrors.name = 'Name is required';
        if (!formData.email) newErrors.email = 'Email is required';
        else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) newErrors.email = 'Invalid email';

        if (!formData.phone) newErrors.phone = 'Phone is required';
        else if (!/^[0-9]{10}$/.test(formData.phone)) newErrors.phone = 'Phone must be exactly 10 digits';

        setErrors(newErrors);
        return Object.keys(newErrors).length === 0;
    };

    const handleSaveProfile = async () => {
        if (!validateProfile()) return;
        setStatusMessage('Saving...');

        try {
            const res = await fetch(`${API_URL}/sales/executive/${profile.id}/profile`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify(formData)
            });

            if (res.ok) {
                setStatusMessage('Profile updated successfully!');
                setIsEditing(false);
                fetchProfile(); // Refresh
                setTimeout(() => setStatusMessage(''), 3000);
            } else {
                const err = await res.json();
                setErrors({ submit: err.message || 'Failed to update profile' });
                setStatusMessage('');
            }
        } catch (e) {
            setErrors({ submit: 'Network error' });
            setStatusMessage('');
        }
    };

    const handleChangePassword = async () => {
        const newErrors: any = {};
        if (passwordData.newPassword.length < 8) newErrors.password = 'Password must be at least 8 characters';
        if (passwordData.newPassword !== passwordData.confirmPassword) newErrors.confirm = 'Passwords do not match';

        if (Object.keys(newErrors).length > 0) {
            setErrors(newErrors);
            return;
        }

        try {
            const res = await fetch(`${API_URL}/sales/executive/${profile.id}/password`, {
                method: 'PATCH',
                headers: {
                    'Content-Type': 'application/json',
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: JSON.stringify({ password: passwordData.newPassword })
            });

            if (res.ok) {
                alert('Password changed successfully!');
                setShowPasswordModal(false);
                setPasswordData({ newPassword: '', confirmPassword: '' });
                setErrors({});
            } else {
                const err = await res.json();
                setErrors({ passwordSubmit: err.message || 'Failed to change password' });
            }
        } catch (e) {
            alert('Network error');
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validation
        if (!file.type.startsWith('image/')) {
            alert('Please upload an image file');
            return;
        }
        if (file.size > 5 * 1024 * 1024) {
            alert('File size must be less than 5MB');
            return;
        }

        setUploading(true);
        const formData = new FormData();
        formData.append('profileImage', file);

        try {
            const res = await fetch(`${API_URL}/sales/executive/${profile.id}/image`, {
                method: 'PATCH',
                headers: {
                    'Authorization': `Bearer ${localStorage.getItem('token')}`
                },
                body: formData
            });

            if (res.ok) {
                const data = await res.json();
                setProfile({ ...profile, profileImage: data.profileImage });
                alert('Profile image updated!');
                fetchProfile(); // Refresh
            } else {
                const err = await res.json();
                alert(err.message || 'Failed to upload image');
            }
        } catch (error) {
            console.error(error);
            alert('Upload failed');
        } finally {
            setUploading(false);
        }
    };

    if (loading) {
        return (
            <div className="p-4 md:p-8 space-y-6">
                <Skeleton className="h-8 w-44" />
                <CardGridSkeleton cards={3} />
                <div className="rounded-xl border p-6" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
                    <Skeleton className="h-10 w-full mb-3" />
                    <Skeleton className="h-10 w-full mb-3" />
                    <Skeleton className="h-10 w-2/3" />
                </div>
            </div>
        );
    }
    if (!profile) return <div className="p-8 text-center text-red-500">Failed to load profile. Please relogin.</div>;

    return (
        <div className="space-y-6">
            <h1 className="heading-2 text-[var(--text-primary)]">My Profile</h1>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* 1. Personal Info - Left Column */}
                <div className="lg:col-span-1 space-y-6">
                    <Card className="h-full">
                        <div className="flex flex-col items-center mb-6">
                            <div className="relative group">
                                <div className="w-24 h-24 rounded-full bg-[var(--primary)]/10 text-[var(--primary)] flex items-center justify-center border-2 border-[var(--primary)]/20 mb-4 overflow-hidden">
                                    {profile.profileImage ? (
                                        <img
                                            src={`${API_URL}${profile.profileImage}`}
                                            alt={profile.name}
                                            className="w-full h-full object-cover"
                                        />
                                    ) : (
                                        <User size={40} />
                                    )}
                                    {uploading && (
                                        <div className="absolute inset-0 bg-black/40 flex items-center justify-center">
                                            <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
                                        </div>
                                    )}
                                </div>
                                <button
                                    onClick={() => fileInputRef.current?.click()}
                                    className="absolute bottom-4 right-0 p-2 bg-[var(--primary)] text-white rounded-full shadow-lg hover:bg-[var(--primary-hover)] transition-all transform hover:scale-110"
                                    disabled={uploading}
                                    title="Update Profile Image"
                                >
                                    <Camera size={14} />
                                </button>
                                <input
                                    type="file"
                                    ref={fileInputRef}
                                    onChange={handleImageUpload}
                                    className="hidden"
                                    accept="image/*"
                                />
                            </div>
                            <h2 className="heading-3 text-center">{profile.name}</h2>
                            <p className="body-small text-[var(--text-secondary)]">{profile.role}</p>
                            <span className="mt-2 text-xs px-2 py-1 rounded bg-[var(--primary)]/10 text-[var(--primary)] font-medium">
                                {profile.employeeId}
                            </span>
                        </div>

                        <div className="space-y-4">
                            <ProfileField icon={<Mail size={16} />} label="Email" value={profile.email} />
                            <ProfileField icon={<Phone size={16} />} label="Mobile" value={profile.mobile} />
                            <ProfileField icon={<MapPin size={16} />} label="Region" value={profile.region} />
                            <ProfileField icon={<Clock size={16} />} label="Last Login" value={profile.lastLogin} />
                        </div>
                    </Card>
                </div>

                {/* Right Column - Stats & Settings */}
                <div className="lg:col-span-2 space-y-6">

                    {/* Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                        <StatCard label="Tenants Onboarded" value={profile.stats.onboarded} icon={<Users size={20} className="text-blue-400" />} />
                        <StatCard label="Active Tenants" value={profile.stats.active} icon={<CheckCircle size={20} className="text-emerald-400" />} />
                        <StatCard label="Trials Activated" value={profile.stats.trials} icon={<Clock size={20} className="text-amber-400" />} />
                        <StatCard label="Upgrades" value={profile.stats.upgrades} icon={<Activity size={20} className="text-purple-400" />} />
                    </div>

                    <Card>
                        <CardHeader title="Commission Rules" />
                        <div className="space-y-3">
                            {(profile.commissionRules || [])
                                .filter((rule: any) => ['ACTIVATION', 'RENEWAL'].includes(rule.action))
                                .map((rule: any) => (
                                    <div key={rule.id} className="flex items-center justify-between rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-4 py-3">
                                        <div>
                                            <div className="font-medium text-[var(--text-primary)]">{rule.action}</div>
                                            <div className="text-xs text-[var(--text-secondary)]">
                                                {rule.calcType === 'PERCENTAGE' ? 'Percentage of subscription value' : 'Fixed payout'}
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <div className="font-semibold text-[var(--primary)]">
                                                {rule.calcType === 'PERCENTAGE' ? `${Number(rule.amount)}%` : `₹${Number(rule.amount).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`}
                                            </div>
                                            <div className={`text-xs ${rule.isActive ? 'text-emerald-500' : 'text-amber-500'}`}>
                                                {rule.isActive ? 'Active' : 'Inactive'}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            {(profile.commissionRules || []).filter((rule: any) => ['ACTIVATION', 'RENEWAL'].includes(rule.action)).length === 0 && (
                                <p className="text-sm text-[var(--text-secondary)]">No individual commission rule assigned. Admin global defaults apply.</p>
                            )}
                        </div>
                    </Card>

                    {/* Settings Form */}
                    <Card>
                        <CardHeader
                            title="Account Settings"
                            action={
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setIsEditing(!isEditing);
                                        setErrors({});
                                        setStatusMessage('');
                                        // Reset form on cancel
                                        if (isEditing) {
                                            setFormData({ name: profile.name, email: profile.email, phone: profile.mobile });
                                        }
                                    }}
                                >
                                    {isEditing ? 'Cancel Edit' : 'Edit Profile'}
                                </Button>
                            }
                        />
                        <div className="space-y-6">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <Input
                                    label="Full Name"
                                    value={formData.name}
                                    onChange={e => setFormData({ ...formData, name: e.target.value })}
                                    disabled={!isEditing}
                                    error={errors.name}
                                />
                                <Input
                                    label="Email Address"
                                    value={formData.email}
                                    onChange={e => setFormData({ ...formData, email: e.target.value })}
                                    disabled={!isEditing}
                                    rightIcon={<Shield size={16} />}
                                    error={errors.email}
                                />
                                <div>
                                    <Input
                                        label="Mobile Number"
                                        value={formData.phone}
                                        onChange={e => {
                                            // Allow 10 digits only
                                            const val = e.target.value.replace(/\D/g, '').slice(0, 10);
                                            setFormData({ ...formData, phone: val });
                                        }}
                                        disabled={!isEditing}
                                        error={errors.phone}
                                        placeholder="10-digit mobile number"
                                    />
                                    {isEditing && <p className="text-xs text-[var(--text-tertiary)] mt-1">Digits only: 0-9</p>}
                                </div>

                                <div className="flex flex-col gap-2">
                                    <label className="body-small font-medium text-[var(--text-primary)]">Language Preference</label>
                                    <select
                                        disabled={!isEditing}
                                        className="w-full h-11 px-4 rounded-lg bg-[var(--input-bg)] border border-[var(--input-border)] text-[var(--text-primary)] focus:ring-2 focus:ring-[var(--input-focus)] outline-none disabled:opacity-50"
                                    >
                                        <option>English (Default)</option>
                                        <option>Tamil</option>
                                        <option>Hindi</option>
                                    </select>
                                </div>
                            </div>

                            {errors.submit && <div className="text-red-500 text-sm">{errors.submit}</div>}
                            {statusMessage && <div className="text-emerald-500 text-sm font-medium">{statusMessage}</div>}

                            <div className="flex gap-3 justify-end pt-4 border-t border-[var(--border-primary)]">
                                <Button
                                    variant="outline"
                                    onClick={() => setShowPasswordModal(true)}
                                >
                                    Change Password
                                </Button>
                                {isEditing && (
                                    <Button
                                        onClick={handleSaveProfile}
                                        disabled={statusMessage === 'Saving...'}
                                        leftIcon={<Save size={16} />}
                                    >
                                        Save Changes
                                    </Button>
                                )}
                            </div>
                        </div>
                    </Card>
                </div>
            </div>

            {/* Password Modal */}
            {showPasswordModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
                    <div className="bg-[var(--card-bg)] border border-[var(--border-primary)] p-6 rounded-xl w-full max-w-md shadow-2xl">
                        <h3 className="text-xl font-bold text-[var(--text-primary)] mb-4">Change Password</h3>

                        <div className="space-y-4">
                            <Input
                                type="password"
                                label="New Password"
                                placeholder="Min 8 characters"
                                value={passwordData.newPassword}
                                onChange={e => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                                error={errors.password}
                            />
                            <Input
                                type="password"
                                label="Confirm Password"
                                placeholder="Re-enter password"
                                value={passwordData.confirmPassword}
                                onChange={e => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                                error={errors.confirm}
                            />

                            {errors.passwordSubmit && <div className="text-red-500 text-sm">{errors.passwordSubmit}</div>}
                        </div>

                        <div className="flex justify-end gap-3 mt-6">
                            <Button variant="ghost" onClick={() => setShowPasswordModal(false)}>Cancel</Button>
                            <Button onClick={handleChangePassword}>Update Password</Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

// Helper Components
function ProfileField({ icon, label, value }: { icon: React.ReactNode, label: string, value: string }) {
    return (
        <div className="flex items-center gap-3 p-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-primary)]">
            <div className="text-[var(--text-tertiary)]">{icon}</div>
            <div>
                <p className="text-xs text-[var(--text-tertiary)]">{label}</p>
                <p className="font-medium text-sm text-[var(--text-primary)]">{value}</p>
            </div>
        </div>
    );
}

function StatCard({ label, value, icon }: { label: string, value: number, icon: React.ReactNode }) {
    return (
        <div className="p-4 rounded-xl bg-[var(--card-bg)] border border-[var(--card-border)] flex flex-col items-center justify-center text-center hover:bg-[var(--card-hover)] transition-colors">
            <div className="mb-2 p-2 rounded-full bg-[var(--bg-secondary)]">
                {icon}
            </div>
            <h3 className="text-2xl font-bold text-[var(--text-primary)]">{value}</h3>
            <p className="text-xs text-[var(--text-secondary)]">{label}</p>
        </div>
    );
}
