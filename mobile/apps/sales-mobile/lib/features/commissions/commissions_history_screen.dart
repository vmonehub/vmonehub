import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../auth/auth_provider.dart';
import 'commissions_service.dart';

class CommissionsHistoryScreen extends StatefulWidget {
  const CommissionsHistoryScreen({super.key});

  @override
  State<CommissionsHistoryScreen> createState() =>
      _CommissionsHistoryScreenState();
}

class _CommissionsHistoryScreenState extends State<CommissionsHistoryScreen> {
  final _service = CommissionsService();

  bool _loading = true;
  String? _error;
  Map<String, dynamic>? _payload;

  String _commissionFilter = 'ALL';
  String _payoutFilter = 'ALL';

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadHistory();
    });
  }

  Future<void> _loadHistory() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    final userId = (auth.user?['id'] ?? '').toString();
    if (token == null || token.isEmpty || userId.isEmpty) {
      await auth.logout();
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final payload = await _service.fetchHistory(token: token, userId: userId);
      setState(() {
        _payload = payload;
      });
    } on CommissionsUnauthorizedException {
      await auth.logout();
      return;
    } on CommissionsApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to load commission history.';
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
    final totalEarnings = _toDouble(_payload?['totalEarnings']);
    final pendingPayout = _toDouble(_payload?['pendingPayout']);
    final commissions = _mapList(_payload?['commissions']);
    final payouts = _mapList(_payload?['payouts']);

    final filteredCommissions = commissions.where((row) {
      if (_commissionFilter == 'ALL') return true;
      return (row['status'] ?? '').toString().toUpperCase() ==
          _commissionFilter;
    }).toList();
    final filteredPayouts = payouts.where((row) {
      if (_payoutFilter == 'ALL') return true;
      return (row['status'] ?? '').toString().toUpperCase() == _payoutFilter;
    }).toList();

    return DefaultTabController(
      length: 2,
      child: Scaffold(
        appBar: AppBar(
          title: const Text('Commission & Payouts'),
          bottom: const TabBar(
            tabs: [
              Tab(text: 'Commissions'),
              Tab(text: 'Payouts'),
            ],
          ),
          actions: [
            IconButton(
              tooltip: 'Refresh',
              onPressed: _loading ? null : _loadHistory,
              icon: const Icon(Icons.refresh),
            ),
          ],
        ),
        body: RefreshIndicator(
          onRefresh: _loadHistory,
          child: ListView(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
                child: Row(
                  children: [
                    Expanded(
                      child: _SummaryCard(
                        label: 'Total Earnings',
                        value: _formatInr(totalEarnings),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _SummaryCard(
                        label: 'Pending Payout',
                        value: _formatInr(pendingPayout),
                      ),
                    ),
                  ],
                ),
              ),
              if (_loading)
                const Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(child: CircularProgressIndicator()),
                )
              else if (_error != null)
                Padding(
                  padding: const EdgeInsets.all(16),
                  child: Card(
                    color: Colors.red.shade50,
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Text(
                        _error!,
                        style: TextStyle(color: Colors.red.shade700),
                      ),
                    ),
                  ),
                )
              else
                SizedBox(
                  height: MediaQuery.of(context).size.height * 0.72,
                  child: TabBarView(
                    children: [
                      _buildCommissionsTab(filteredCommissions),
                      _buildPayoutsTab(filteredPayouts),
                    ],
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _buildCommissionsTab(List<Map<String, dynamic>> commissions) {
    const statuses = ['ALL', 'PENDING', 'APPROVED', 'PAID', 'REVERSED'];
    return Column(
      children: [
        _FilterBar(
          options: statuses,
          selected: _commissionFilter,
          onSelect: (value) {
            setState(() {
              _commissionFilter = value;
            });
          },
        ),
        Expanded(
          child: commissions.isEmpty
              ? const Center(child: Text('No commission records.'))
              : ListView.builder(
                  itemCount: commissions.length,
                  itemBuilder: (context, index) {
                    final row = commissions[index];
                    final description = (row['description'] ?? '').toString();
                    final type = (row['type'] ?? '').toString();
                    final status =
                        (row['status'] ?? '').toString().toUpperCase();
                    final amount = _toDouble(row['amount']);
                    final createdAt = (row['createdAt'] ?? '').toString();
                    final approvedAt = (row['approvedAt'] ?? '').toString();

                    return Card(
                      margin: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    description.isNotEmpty
                                        ? description
                                        : (type.isNotEmpty
                                            ? '$type Commission'
                                            : 'Commission'),
                                    style: const TextStyle(
                                      fontWeight: FontWeight.w700,
                                    ),
                                  ),
                                ),
                                _StatusChip(status: status),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              _formatInr(amount),
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            if (createdAt.isNotEmpty)
                              Text(
                                'Created: ${_formatDateTime(createdAt)}',
                                style: const TextStyle(color: Colors.black54),
                              ),
                            if (approvedAt.isNotEmpty)
                              Text(
                                'Approved: ${_formatDateTime(approvedAt)}',
                                style: const TextStyle(color: Colors.black54),
                              ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  Widget _buildPayoutsTab(List<Map<String, dynamic>> payouts) {
    const statuses = ['ALL', 'REQUESTED', 'APPROVED', 'PROCESSED', 'REJECTED'];
    return Column(
      children: [
        _FilterBar(
          options: statuses,
          selected: _payoutFilter,
          onSelect: (value) {
            setState(() {
              _payoutFilter = value;
            });
          },
        ),
        Expanded(
          child: payouts.isEmpty
              ? const Center(child: Text('No payout requests yet.'))
              : ListView.builder(
                  itemCount: payouts.length,
                  itemBuilder: (context, index) {
                    final row = payouts[index];
                    final status =
                        (row['status'] ?? '').toString().toUpperCase();
                    final amount = _toDouble(row['amount']);
                    final requestedAt = (row['requestedAt'] ?? '').toString();
                    final processedAt = (row['processedAt'] ?? '').toString();
                    final txnRef = (row['transactionRef'] ?? '').toString();

                    return Card(
                      margin: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                      child: Padding(
                        padding: const EdgeInsets.all(12),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Row(
                              children: [
                                const Expanded(
                                  child: Text(
                                    'Payout Request',
                                    style:
                                        TextStyle(fontWeight: FontWeight.w700),
                                  ),
                                ),
                                _StatusChip(status: status),
                              ],
                            ),
                            const SizedBox(height: 6),
                            Text(
                              _formatInr(amount),
                              style: const TextStyle(
                                fontSize: 18,
                                fontWeight: FontWeight.w700,
                              ),
                            ),
                            if (requestedAt.isNotEmpty)
                              Text(
                                'Requested: ${_formatDateTime(requestedAt)}',
                                style: const TextStyle(color: Colors.black54),
                              ),
                            if (processedAt.isNotEmpty)
                              Text(
                                'Processed: ${_formatDateTime(processedAt)}',
                                style: const TextStyle(color: Colors.black54),
                              ),
                            if (txnRef.isNotEmpty)
                              Text(
                                'Txn Ref: $txnRef',
                                style: const TextStyle(color: Colors.black54),
                              ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
      ],
    );
  }

  List<Map<String, dynamic>> _mapList(dynamic input) {
    if (input is! List) return [];
    return input
        .whereType<Map>()
        .map((row) => Map<String, dynamic>.from(row))
        .toList();
  }

  double _toDouble(dynamic value) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '0') ?? 0;
  }

  String _formatInr(double value) {
    return '₹${value.toStringAsFixed(2)}';
  }

  String _formatDateTime(String raw) {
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

class _SummaryCard extends StatelessWidget {
  final String label;
  final String value;

  const _SummaryCard({
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: const TextStyle(fontSize: 12, color: Colors.black54),
            ),
            const SizedBox(height: 4),
            Text(
              value,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
            ),
          ],
        ),
      ),
    );
  }
}

class _FilterBar extends StatelessWidget {
  final List<String> options;
  final String selected;
  final ValueChanged<String> onSelect;

  const _FilterBar({
    required this.options,
    required this.selected,
    required this.onSelect,
  });

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 44,
      child: ListView(
        scrollDirection: Axis.horizontal,
        padding: const EdgeInsets.symmetric(horizontal: 12),
        children: options
            .map(
              (status) => Padding(
                padding: const EdgeInsets.only(right: 8),
                child: ChoiceChip(
                  label: Text(status),
                  selected: selected == status,
                  onSelected: (_) => onSelect(status),
                ),
              ),
            )
            .toList(),
      ),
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
      case 'PENDING':
      case 'REQUESTED':
        bg = Colors.orange.shade100;
        fg = Colors.orange.shade900;
        break;
      case 'APPROVED':
        bg = Colors.indigo.shade100;
        fg = Colors.indigo.shade900;
        break;
      case 'PAID':
      case 'PROCESSED':
        bg = Colors.green.shade100;
        fg = Colors.green.shade900;
        break;
      case 'REVERSED':
      case 'REJECTED':
        bg = Colors.red.shade100;
        fg = Colors.red.shade900;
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
        style: TextStyle(fontSize: 11, fontWeight: FontWeight.w700, color: fg),
      ),
    );
  }
}
