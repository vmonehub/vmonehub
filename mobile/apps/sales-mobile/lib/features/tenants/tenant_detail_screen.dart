import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../auth/auth_provider.dart';
import 'tenants_service.dart';

class TenantDetailScreen extends StatefulWidget {
  final String tenantId;

  const TenantDetailScreen({super.key, required this.tenantId});

  @override
  State<TenantDetailScreen> createState() => _TenantDetailScreenState();
}

class _TenantDetailScreenState extends State<TenantDetailScreen> {
  final _service = TenantsService();

  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _emailController = TextEditingController();
  final _streetController = TextEditingController();

  bool _loading = true;
  bool _saving = false;
  bool _editing = false;
  String? _error;

  Map<String, dynamic>? _tenant;
  List<Map<String, dynamic>> _plans = [];
  List<Map<String, dynamic>> _states = [];
  List<Map<String, dynamic>> _cities = [];
  List<Map<String, dynamic>> _payments = [];

  String _businessType = 'RETAIL';
  String? _stateCode;
  String? _stateName;
  String? _city;
  String? _planId;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadAll();
    });
  }

  @override
  void dispose() {
    _nameController.dispose();
    _phoneController.dispose();
    _emailController.dispose();
    _streetController.dispose();
    super.dispose();
  }

  Future<void> _loadAll() async {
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
      final tenant = await _service.fetchTenantDetail(
        token: token,
        tenantId: widget.tenantId,
      );
      final plans = await _service.fetchPlans();
      final states = await _service.fetchStates(token: token);
      final payments = await _service.fetchTenantPayments(
        token: token,
        tenantId: widget.tenantId,
      );

      setState(() {
        _tenant = tenant;
        _plans = plans;
        _states = states;
        _payments = payments;
      });

      _hydrateFormFromTenant(tenant);

      final stateCode = (tenant['stateCode'] ?? '').toString();
      if (stateCode.isNotEmpty) {
        await _loadCities(stateCode);
      }
    } on TenantsUnauthorizedException {
      await auth.logout();
      return;
    } on TenantsApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to load tenant details.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
        });
      }
    }
  }

  void _hydrateFormFromTenant(Map<String, dynamic> tenant) {
    _nameController.text = (tenant['name'] ?? '').toString();
    _businessType = (tenant['businessType'] ?? 'RETAIL').toString();
    _phoneController.text = (tenant['phone'] ?? '').toString();
    _emailController.text = (tenant['email'] ?? '').toString();
    _streetController.text =
        (tenant['street'] ?? tenant['address'] ?? '').toString();
    _city = (tenant['city'] ?? '').toString();
    _stateName = (tenant['state'] ?? '').toString();
    _stateCode = (tenant['stateCode'] ?? '').toString();
    _planId = (tenant['plan'] is Map ? (tenant['plan'] as Map)['id'] : null)
        ?.toString();
  }

  Future<void> _loadCities(String stateCode) async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) return;

    try {
      final cities =
          await _service.fetchCities(token: token, stateCode: stateCode);
      setState(() {
        _cities = cities;
      });
    } catch (_) {
      setState(() {
        _cities = [];
      });
    }
  }

  Future<void> _save() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }

    if (_nameController.text.trim().isEmpty ||
        _emailController.text.trim().isEmpty ||
        _phoneController.text.trim().isEmpty) {
      setState(() {
        _error = 'Name, phone, and email are required.';
      });
      return;
    }

    setState(() {
      _saving = true;
      _error = null;
    });

    try {
      await _service.updateTenant(
        token: token,
        tenantId: widget.tenantId,
        body: {
          'name': _nameController.text.trim(),
          'businessType': _businessType,
          'phone': _phoneController.text.trim(),
          'email': _emailController.text.trim().toLowerCase(),
          'street': _streetController.text.trim(),
          'city': _city ?? '',
          'state': _stateName ?? '',
          'stateCode': _stateCode ?? '',
          if ((_planId ?? '').isNotEmpty) 'planId': _planId,
        },
      );

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Tenant updated successfully.')),
      );
      setState(() {
        _editing = false;
      });
      await _loadAll();
    } on TenantsUnauthorizedException {
      await auth.logout();
    } on TenantsApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to save tenant details.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _saving = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final tenant = _tenant;
    final title = (tenant?['name'] ?? 'Tenant').toString();
    final gstin = (tenant?['gstin'] ?? '').toString();
    final status = (tenant?['status'] ?? '').toString();

    return Scaffold(
      appBar: AppBar(
        title: Text(title),
        actions: [
          if (!_loading && tenant != null)
            IconButton(
              onPressed: _saving
                  ? null
                  : () {
                      setState(() {
                        _editing = !_editing;
                        _error = null;
                        if (!_editing) {
                          _hydrateFormFromTenant(tenant);
                        }
                      });
                    },
              icon: Icon(_editing ? Icons.close : Icons.edit),
              tooltip: _editing ? 'Cancel' : 'Edit',
            ),
          IconButton(
            onPressed: _loading ? null : _loadAll,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : tenant == null
              ? Center(
                  child: Text(_error ?? 'Tenant not found'),
                )
              : RefreshIndicator(
                  onRefresh: _loadAll,
                  child: ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      if (_error != null)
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
                      Card(
                        child: Padding(
                          padding: const EdgeInsets.all(12),
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                'Status: $status',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                              const SizedBox(height: 4),
                              Text('GSTIN: ${gstin.isEmpty ? 'N/A' : gstin}'),
                            ],
                          ),
                        ),
                      ),
                      const SizedBox(height: 10),
                      _buildBusinessForm(),
                      const SizedBox(height: 10),
                      _buildPaymentHistory(),
                      if (_editing) ...[
                        const SizedBox(height: 12),
                        SizedBox(
                          height: 48,
                          child: ElevatedButton(
                            onPressed: _saving ? null : _save,
                            child: _saving
                                ? const SizedBox(
                                    width: 16,
                                    height: 16,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                    ),
                                  )
                                : const Text('Save Changes'),
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
    );
  }

  Widget _buildBusinessForm() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            const Text(
              'Business Information',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _nameController,
              enabled: _editing,
              decoration: const InputDecoration(
                labelText: 'Business Name',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              key: ValueKey('tenant_business_type_$_businessType'),
              initialValue: _businessType,
              onChanged: !_editing
                  ? null
                  : (value) {
                      if (value == null) return;
                      setState(() {
                        _businessType = value;
                      });
                    },
              items: const [
                DropdownMenuItem(value: 'RETAIL', child: Text('Retail')),
                DropdownMenuItem(value: 'WHOLESALE', child: Text('Wholesale')),
                DropdownMenuItem(
                  value: 'MANUFACTURING',
                  child: Text('Manufacturing'),
                ),
                DropdownMenuItem(value: 'SERVICES', child: Text('Services')),
              ],
              decoration: const InputDecoration(
                labelText: 'Business Type',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _phoneController,
              enabled: _editing,
              decoration: const InputDecoration(
                labelText: 'Phone',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _emailController,
              enabled: _editing,
              decoration: const InputDecoration(
                labelText: 'Email',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _streetController,
              enabled: _editing,
              decoration: const InputDecoration(
                labelText: 'Street',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              key: ValueKey('tenant_state_${_stateCode}_$_editing'),
              initialValue: _stateCode,
              onChanged: !_editing
                  ? null
                  : (value) {
                      if (value == null || value.isEmpty) return;
                      final state = _states.firstWhere(
                        (row) => row['gstCode']?.toString() == value,
                        orElse: () => <String, dynamic>{},
                      );
                      setState(() {
                        _stateCode = value;
                        _stateName = (state['name'] ?? '').toString();
                        _city = null;
                      });
                      _loadCities(value);
                    },
              items: _states
                  .map(
                    (row) => DropdownMenuItem<String>(
                      value: (row['gstCode'] ?? '').toString(),
                      child: Text((row['name'] ?? '').toString()),
                    ),
                  )
                  .toList(),
              decoration: const InputDecoration(
                labelText: 'State',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              key: ValueKey('tenant_city_${_stateCode}_$_city'),
              initialValue: _city,
              onChanged: !_editing
                  ? null
                  : (value) {
                      if (value == null || value.isEmpty) return;
                      setState(() {
                        _city = value;
                      });
                    },
              items: _cities
                  .map(
                    (row) => DropdownMenuItem<String>(
                      value: (row['name'] ?? '').toString(),
                      child: Text((row['name'] ?? '').toString()),
                    ),
                  )
                  .toList(),
              decoration: const InputDecoration(
                labelText: 'City',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 10),
            DropdownButtonFormField<String>(
              key: ValueKey('tenant_plan_${_planId}_$_editing'),
              initialValue: _planId,
              onChanged: !_editing
                  ? null
                  : (value) {
                      if (value == null) return;
                      setState(() {
                        _planId = value;
                      });
                    },
              items: _plans
                  .map(
                    (row) => DropdownMenuItem<String>(
                      value: (row['id'] ?? '').toString(),
                      child: Text((row['name'] ?? 'Plan').toString()),
                    ),
                  )
                  .toList(),
              decoration: const InputDecoration(
                labelText: 'Plan',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildPaymentHistory() {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Payment History',
              style: TextStyle(fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            if (_payments.isEmpty)
              const Text('No payment records found.')
            else
              ..._payments.take(10).map((row) {
                final status = (row['status'] ?? '').toString().toUpperCase();
                final quotation = (row['quotationNumber'] ?? '').toString();
                final amount = _toMoney(row['totalAmount']);
                final method = (row['paymentMethod'] ?? '').toString();
                final createdAt = (row['createdAt'] ?? '').toString();
                return Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(10),
                  decoration: BoxDecoration(
                    border: Border.all(color: Colors.black12),
                    borderRadius: BorderRadius.circular(8),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Quotation: $quotation',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                      const SizedBox(height: 2),
                      Text('Status: $status'),
                      Text('Amount: ₹$amount'),
                      if (method.isNotEmpty) Text('Method: $method'),
                      if (createdAt.isNotEmpty)
                        Text('Created: ${_date(createdAt)}'),
                    ],
                  ),
                );
              }),
          ],
        ),
      ),
    );
  }

  String _toMoney(dynamic value) {
    if (value is num) return value.toStringAsFixed(2);
    return (double.tryParse(value?.toString() ?? '0') ?? 0).toStringAsFixed(2);
  }

  String _date(String raw) {
    try {
      final dt = DateTime.parse(raw).toLocal();
      final month = dt.month.toString().padLeft(2, '0');
      final day = dt.day.toString().padLeft(2, '0');
      final hour = dt.hour.toString().padLeft(2, '0');
      final minute = dt.minute.toString().padLeft(2, '0');
      return '${dt.year}-$month-$day $hour:$minute';
    } catch (_) {
      return raw;
    }
  }
}
