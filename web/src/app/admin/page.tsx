export default function AdminDashboard() {
    return (
        <div className="p-8">
            <h1 className="text-3xl font-bold mb-6">VM Control - Admin Portal</h1>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="p-6 bg-white shadow rounded-lg border">
                    <h2 className="text-xl font-semibold">Tenants</h2>
                    <p className="text-gray-600">Manage businesses and subscriptions</p>
                    <button className="mt-4 px-4 py-2 bg-blue-600 text-white rounded">View Tenants</button>
                </div>
                <div className="p-6 bg-white shadow rounded-lg border">
                    <h2 className="text-xl font-semibold">Sales Executives</h2>
                    <p className="text-gray-600">Track commissions and approvals</p>
                    <button className="mt-4 px-4 py-2 bg-blue-600 text-white rounded">Manage Sales</button>
                </div>
                <div className="p-6 bg-white shadow rounded-lg border">
                    <h2 className="text-xl font-semibold">System Config</h2>
                    <p className="text-gray-600">Global settings and audit logs</p>
                    <button className="mt-4 px-4 py-2 bg-gray-600 text-white rounded">Settings</button>
                </div>
            </div>
        </div>
    );
}
