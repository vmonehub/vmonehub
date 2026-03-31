import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/premium_background.dart';
import '../../core/widgets/premium_card.dart';
import '../auth/auth_provider.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({super.key});

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _tabIndex = 0;

  static const List<_TabConfig> _tabs = [
    _TabConfig(
      label: 'Dashboard',
      icon: Icons.space_dashboard_outlined,
      filledIcon: Icons.space_dashboard_rounded,
    ),
    _TabConfig(
      label: 'Sales',
      icon: Icons.receipt_long_outlined,
      filledIcon: Icons.receipt_long_rounded,
    ),
    _TabConfig(
      label: 'Customers',
      icon: Icons.people_outline,
      filledIcon: Icons.people_alt_rounded,
    ),
    _TabConfig(
      label: 'Inventory',
      icon: Icons.inventory_2_outlined,
      filledIcon: Icons.inventory_2_rounded,
    ),
    _TabConfig(
      label: 'More',
      icon: Icons.more_horiz,
      filledIcon: Icons.more_horiz_rounded,
    ),
  ];

  Future<void> _refreshSession() async {
    final auth = context.read<AuthProvider>();
    final ok = await auth.refreshSession();
    if (!mounted || ok || auth.error == null) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(auth.error!)),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Consumer<AuthProvider>(
      builder: (context, auth, _) {
        final activeTab = _tabs[_tabIndex];
        final busy = auth.refreshingSession || auth.switchingTenant;

        return Scaffold(
          appBar: AppBar(
            title: Text(activeTab.label),
            actions: [
              IconButton(
                tooltip: 'Refresh session',
                onPressed: busy ? null : _refreshSession,
                icon: const Icon(Icons.refresh),
              ),
              IconButton(
                tooltip: 'Logout',
                onPressed: busy ? null : auth.logout,
                icon: const Icon(Icons.logout),
              ),
            ],
          ),
          body: PremiumBackground(
            child: RefreshIndicator(
              onRefresh: _refreshSession,
              child: ListView(
                padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
                children: [
                  if (busy) ...[
                    const LinearProgressIndicator(minHeight: 3),
                    const SizedBox(height: 10),
                  ],
                  _AccountCard(auth: auth),
                  const SizedBox(height: 10),
                  _TenantSelector(auth: auth),
                  const SizedBox(height: 10),
                  if (auth.error != null) ...[
                    PremiumCard(
                      child: Text(
                        auth.error!,
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: AppTheme.danger,
                            ),
                      ),
                    ),
                    const SizedBox(height: 10),
                  ],
                  _buildTabContent(auth),
                ],
              ),
            ),
          ),
          bottomNavigationBar: NavigationBar(
            selectedIndex: _tabIndex,
            onDestinationSelected: (index) {
              setState(() {
                _tabIndex = index;
              });
            },
            destinations: _tabs
                .map(
                  (tab) => NavigationDestination(
                    icon: Icon(tab.icon),
                    selectedIcon: Icon(tab.filledIcon),
                    label: tab.label,
                  ),
                )
                .toList(),
          ),
        );
      },
    );
  }

  Widget _buildTabContent(AuthProvider auth) {
    if (_tabIndex == 0) {
      final activeTenant = auth.tenants.where((tenant) {
        return _text(tenant['tenantId']) == auth.activeTenantId;
      }).toList();
      final activeTenantName = activeTenant.isEmpty
          ? 'Not selected'
          : _text(activeTenant.first['name']).isEmpty
              ? _text(activeTenant.first['tenantId'])
              : _text(activeTenant.first['name']);

      return Column(
        children: [
          PremiumCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Workspace Snapshot',
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: _InlineStat(
                        label: 'Businesses',
                        value: '${auth.tenants.length}',
                      ),
                    ),
                    const SizedBox(width: 8),
                    Expanded(
                      child: _InlineStat(
                        label: 'Role',
                        value: auth.userRole.isEmpty ? 'N/A' : auth.userRole,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                _InlineStat(
                  label: 'Active Business',
                  value: activeTenantName,
                ),
              ],
            ),
          ),
          const SizedBox(height: 10),
          const _FeaturePlaceholder(
            title: 'Phase 2 in Progress',
            body:
                'Next screens: Dashboard metrics, invoice list, customers, and inventory using existing VMBillX APIs.',
            icon: Icons.auto_graph_rounded,
          ),
        ],
      );
    }

    if (_tabIndex == 1) {
      return const _FeaturePlaceholder(
        title: 'Sales Module',
        body:
            'Invoice list, invoice detail, and payment actions will be added next.',
        icon: Icons.receipt_long_rounded,
      );
    }

    if (_tabIndex == 2) {
      return const _FeaturePlaceholder(
        title: 'Customers Module',
        body:
            'Customer list and search will be connected in the next milestone.',
        icon: Icons.people_alt_rounded,
      );
    }

    if (_tabIndex == 3) {
      return const _FeaturePlaceholder(
        title: 'Inventory Module',
        body:
            'Item list, stock status, and adjustments are planned for Phase 2.',
        icon: Icons.inventory_2_rounded,
      );
    }

    return const _FeaturePlaceholder(
      title: 'More',
      body: 'Profile, settings, and app preferences will be included here.',
      icon: Icons.settings_rounded,
    );
  }

  String _text(dynamic value) {
    if (value == null) return '';
    return value.toString().trim();
  }
}

class _AccountCard extends StatelessWidget {
  final AuthProvider auth;

  const _AccountCard({required this.auth});

  @override
  Widget build(BuildContext context) {
    return PremiumCard(
      padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
      child: Container(
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            begin: Alignment.topLeft,
            end: Alignment.bottomRight,
            colors: [
              Color(0xFF0D9488),
              Color(0xFF0F766E),
            ],
          ),
          borderRadius: BorderRadius.circular(16),
        ),
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              'Welcome',
              style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                    color: Colors.white.withValues(alpha: 0.92),
                  ),
            ),
            const SizedBox(height: 2),
            Text(
              auth.userName,
              style: Theme.of(context).textTheme.headlineMedium?.copyWith(
                    color: Colors.white,
                    fontWeight: FontWeight.w700,
                  ),
            ),
            if (auth.userEmail.isNotEmpty) ...[
              const SizedBox(height: 6),
              Text(
                auth.userEmail,
                style: Theme.of(context).textTheme.bodySmall?.copyWith(
                      color: Colors.white.withValues(alpha: 0.9),
                    ),
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _TenantSelector extends StatelessWidget {
  final AuthProvider auth;

  const _TenantSelector({required this.auth});

  @override
  Widget build(BuildContext context) {
    final tenants = auth.tenants;
    final activeTenantId = auth.activeTenantId;

    if (tenants.isEmpty) {
      return const PremiumCard(
        child: Text(
          'No active business mapping found for this account.',
        ),
      );
    }

    final tenantIds = tenants.map((row) => _asText(row['tenantId'])).toSet();
    final selectedTenantId =
        tenantIds.contains(activeTenantId) ? activeTenantId : null;

    return PremiumCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            'Business Context',
            style: Theme.of(context).textTheme.titleLarge,
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: selectedTenantId,
            items: tenants.map((tenant) {
              final tenantId = _asText(tenant['tenantId']);
              final tenantName = _asText(tenant['name']);
              final tenantStatus = _asText(tenant['status']).toUpperCase();
              final label = tenantName.isEmpty
                  ? tenantId
                  : '$tenantName (${tenantStatus.isEmpty ? 'N/A' : tenantStatus})';
              return DropdownMenuItem<String>(
                value: tenantId,
                child: Text(label),
              );
            }).toList(),
            onChanged: auth.switchingTenant
                ? null
                : (value) async {
                    if (value == null || value.trim().isEmpty) return;
                    final ok = await auth.switchTenant(value);
                    if (!context.mounted) return;
                    final messenger = ScaffoldMessenger.of(context);
                    messenger.showSnackBar(
                      SnackBar(
                        content: Text(
                          ok
                              ? 'Business switched successfully.'
                              : (auth.error ?? 'Unable to switch business.'),
                        ),
                      ),
                    );
                  },
            decoration: const InputDecoration(
              labelText: 'Active Business',
              prefixIcon: Icon(Icons.apartment_outlined),
            ),
          ),
        ],
      ),
    );
  }

  static String _asText(dynamic value) {
    if (value == null) return '';
    return value.toString().trim();
  }
}

class _InlineStat extends StatelessWidget {
  final String label;
  final String value;

  const _InlineStat({
    required this.label,
    required this.value,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(10),
      decoration: BoxDecoration(
        color: const Color(0xFFEFF8F8),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AppTheme.cardBorder),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: Theme.of(context).textTheme.bodySmall,
          ),
          const SizedBox(height: 4),
          Text(
            value,
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
          ),
        ],
      ),
    );
  }
}

class _FeaturePlaceholder extends StatelessWidget {
  final String title;
  final String body;
  final IconData icon;

  const _FeaturePlaceholder({
    required this.title,
    required this.body,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return PremiumCard(
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 42,
            height: 42,
            decoration: BoxDecoration(
              color: const Color(0x220D9488),
              borderRadius: BorderRadius.circular(12),
            ),
            child: Icon(
              icon,
              color: AppTheme.brandTealDark,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: Theme.of(context).textTheme.titleLarge,
                ),
                const SizedBox(height: 4),
                Text(
                  body,
                  style: Theme.of(context).textTheme.bodySmall,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _TabConfig {
  final String label;
  final IconData icon;
  final IconData filledIcon;

  const _TabConfig({
    required this.label,
    required this.icon,
    required this.filledIcon,
  });
}
