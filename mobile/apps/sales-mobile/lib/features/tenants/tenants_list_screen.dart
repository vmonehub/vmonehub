import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../auth/auth_provider.dart';
import 'tenant_detail_screen.dart';
import 'tenants_service.dart';

class TenantsListScreen extends StatefulWidget {
  final String salesId;

  const TenantsListScreen({super.key, required this.salesId});

  @override
  State<TenantsListScreen> createState() => _TenantsListScreenState();
}

class _TenantsListScreenState extends State<TenantsListScreen> {
  final _service = TenantsService();
  final _searchController = TextEditingController();

  bool _loading = true;
  String? _error;
  List<Map<String, dynamic>> _tenants = [];
  String _search = '';

  @override
  void initState() {
    super.initState();
    _searchController.addListener(() {
      setState(() {
        _search = _searchController.text.trim().toLowerCase();
      });
    });
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadTenants();
    });
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadTenants() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final tenants = await _service.fetchSalesTenants(
        token: token,
        salesId: widget.salesId,
      );
      setState(() {
        _tenants = tenants;
      });
    } on TenantsUnauthorizedException {
      await auth.logout();
      return;
    } on TenantsApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to load tenants.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _tenants.where((row) {
      if (_search.isEmpty) return true;
      final name = (row['name'] ?? '').toString().toLowerCase();
      final phone = (row['phone'] ?? '').toString().toLowerCase();
      return name.contains(_search) || phone.contains(_search);
    }).toList();

    final total = _tenants.length;
    final active = _tenants
        .where(
            (row) => (row['status'] ?? '').toString().toUpperCase() == 'ACTIVE')
        .length;
    final trialActive = _tenants
        .where(
          (row) =>
              (row['status'] ?? '').toString().toUpperCase() == 'TRIAL_ACTIVE',
        )
        .length;
    final trialExpired = _tenants
        .where(
          (row) =>
              (row['status'] ?? '').toString().toUpperCase() == 'TRIAL_EXPIRED',
        )
        .length;

    return Scaffold(
      appBar: AppBar(
        title: const Text('My Tenants'),
        actions: [
          IconButton(
            onPressed: _loading ? null : _loadTenants,
            icon: const Icon(Icons.refresh),
            tooltip: 'Refresh',
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _loadTenants,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            _SummaryCard(
              total: total,
              active: active,
              trialActive: trialActive,
              trialExpired: trialExpired,
            ),
            const SizedBox(height: 12),
            TextField(
              controller: _searchController,
              decoration: const InputDecoration(
                labelText: 'Search by name or phone',
                border: OutlineInputBorder(),
                prefixIcon: Icon(Icons.search),
              ),
            ),
            const SizedBox(height: 12),
            if (_loading) ...[
              const Center(child: CircularProgressIndicator()),
            ] else if (_error != null) ...[
              Card(
                color: Colors.red.shade50,
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Text(
                    _error!,
                    style: TextStyle(color: Colors.red.shade700),
                  ),
                ),
              ),
            ] else if (filtered.isEmpty) ...[
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(12),
                  child: Text('No tenants found.'),
                ),
              ),
            ] else ...[
              ...filtered.map((tenant) {
                final status =
                    (tenant['status'] ?? 'UNKNOWN').toString().toUpperCase();
                final plan = (tenant['plan'] ?? 'N/A').toString();
                final phone = (tenant['phone'] ?? '').toString();
                final email = (tenant['adminEmail'] ?? '').toString();
                final name = (tenant['name'] ?? 'Tenant').toString();
                final businessType = (tenant['businessType'] ?? '').toString();
                final onboardedAt = (tenant['onboardedAt'] ?? '').toString();

                return Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: ListTile(
                    contentPadding: const EdgeInsets.all(12),
                    title: Text(name),
                    subtitle: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const SizedBox(height: 4),
                        Text('Type: $businessType'),
                        Text('Plan: $plan'),
                        Text('Phone: $phone'),
                        if (email.isNotEmpty && email != 'N/A')
                          Text('Admin: $email'),
                        if (onboardedAt.isNotEmpty)
                          Text('Onboarded: ${_formatDate(onboardedAt)}'),
                        const SizedBox(height: 4),
                        _StatusChip(status: status),
                      ],
                    ),
                    onTap: () async {
                      final tenantId = (tenant['id'] ?? '').toString();
                      if (tenantId.isEmpty) return;
                      await Navigator.of(context).push<bool>(
                        MaterialPageRoute(
                          builder: (_) =>
                              TenantDetailScreen(tenantId: tenantId),
                        ),
                      );
                      await _loadTenants();
                    },
                  ),
                );
              }),
            ],
          ],
        ),
      ),
    );
  }

  String _formatDate(String raw) {
    try {
      final date = DateTime.parse(raw).toLocal();
      final month = date.month.toString().padLeft(2, '0');
      final day = date.day.toString().padLeft(2, '0');
      return '${date.year}-$month-$day';
    } catch (_) {
      return raw;
    }
  }
}

class _SummaryCard extends StatelessWidget {
  final int total;
  final int active;
  final int trialActive;
  final int trialExpired;

  const _SummaryCard({
    required this.total,
    required this.active,
    required this.trialActive,
    required this.trialExpired,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            _StatCell(label: 'Total', value: '$total'),
            _StatCell(label: 'Active', value: '$active'),
            _StatCell(label: 'Trial', value: '$trialActive'),
            _StatCell(label: 'Expired', value: '$trialExpired'),
          ],
        ),
      ),
    );
  }
}

class _StatCell extends StatelessWidget {
  final String label;
  final String value;

  const _StatCell({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
        ),
        Text(
          label,
          style: const TextStyle(fontSize: 12, color: Colors.black54),
        ),
      ],
    );
  }
}

class _StatusChip extends StatelessWidget {
  final String status;

  const _StatusChip({required this.status});

  @override
  Widget build(BuildContext context) {
    Color bg;
    Color fg;

    switch (status) {
      case 'ACTIVE':
        bg = Colors.green.shade100;
        fg = Colors.green.shade800;
        break;
      case 'TRIAL_ACTIVE':
        bg = Colors.amber.shade100;
        fg = Colors.amber.shade900;
        break;
      case 'TRIAL_EXPIRED':
        bg = Colors.red.shade100;
        fg = Colors.red.shade800;
        break;
      default:
        bg = Colors.grey.shade200;
        fg = Colors.grey.shade800;
        break;
    }

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: bg,
        borderRadius: BorderRadius.circular(999),
      ),
      child: Text(
        status,
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w600, color: fg),
      ),
    );
  }
}
