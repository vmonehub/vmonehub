import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/gradient_button.dart';
import '../../core/widgets/premium_background.dart';
import '../../core/widgets/premium_card.dart';
import '../auth/auth_provider.dart';
import 'dashboard_service.dart';
import 'models/sales_dashboard.dart';
import '../onboarding/onboarding_screen.dart';
import '../tenants/tenants_list_screen.dart';
import '../notifications/notifications_screen.dart';
import '../profile/profile_screen.dart';
import '../commissions/commissions_history_screen.dart';

class DashboardScreen extends StatefulWidget {
  const DashboardScreen({super.key});

  @override
  State<DashboardScreen> createState() => _DashboardScreenState();
}

class _DashboardScreenState extends State<DashboardScreen> {
  final DashboardService _dashboardService = DashboardService();

  SalesDashboard? _dashboard;
  int _unreadNotifications = 0;
  bool _loading = true;
  bool _requestingPayout = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadDashboard();
    });
  }

  Future<void> _loadDashboard() async {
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
      final results = await Future.wait([
        _dashboardService.fetchDashboard(token: token, userId: userId),
        _dashboardService.fetchUnreadCount(token: token),
      ]);

      setState(() {
        _dashboard = results[0] as SalesDashboard;
        _unreadNotifications = results[1] as int;
      });
    } on DashboardUnauthorizedException {
      await auth.logout();
      return;
    } on DashboardApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to load dashboard.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
        });
      }
    }
  }

  Future<void> _requestPayout() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    final amount = _dashboard?.pendingPayout ?? 0;
    if (token == null || amount <= 0 || _requestingPayout) return;

    setState(() {
      _requestingPayout = true;
      _error = null;
    });

    try {
      await _dashboardService.requestPayout(token: token, amount: amount);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Payout request sent to admin.')),
      );
      await _loadDashboard();
    } on DashboardUnauthorizedException {
      await auth.logout();
    } on DashboardApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to request payout.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _requestingPayout = false;
        });
      }
    }
  }

  Future<void> _openCommissions() async {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const CommissionsHistoryScreen()),
    );
    if (!mounted) return;
    await _loadDashboard();
  }

  Future<void> _openProfile() async {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const ProfileScreen()),
    );
    if (!mounted) return;
    await _loadDashboard();
  }

  Future<void> _openNotifications() async {
    await Navigator.of(context).push(
      MaterialPageRoute(builder: (_) => const NotificationsScreen()),
    );
    if (!mounted) return;
    await _loadDashboard();
  }

  Future<void> _openOnboarding() async {
    final salesId = (_dashboard?.id ?? '').toString();
    if (salesId.isEmpty) {
      _showMissingSalesProfileError();
      return;
    }
    final result = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => OnboardingScreen(salesId: salesId)),
    );
    if (result != true || !mounted) return;
    await _loadDashboard();
  }

  Future<void> _openTenants() async {
    final salesId = (_dashboard?.id ?? '').toString();
    if (salesId.isEmpty) {
      _showMissingSalesProfileError();
      return;
    }
    final changed = await Navigator.of(context).push<bool>(
      MaterialPageRoute(builder: (_) => TenantsListScreen(salesId: salesId)),
    );
    if (changed != true || !mounted) return;
    await _loadDashboard();
  }

  void _showMissingSalesProfileError() {
    setState(() {
      _error = 'Sales profile is not loaded yet. Try refreshing dashboard.';
    });
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthProvider>();
    final userName =
        (_dashboard?.name ?? auth.user?['name'] ?? 'Sales Executive')
            .toString();

    return Scaffold(
      appBar: AppBar(
        title: const Text('VM Sales'),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: _loading ? null : _loadDashboard,
            icon: const Icon(Icons.refresh),
          ),
          IconButton(
            tooltip: 'Logout',
            onPressed: () => context.read<AuthProvider>().logout(),
            icon: const Icon(Icons.logout),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: _loading ? null : _openOnboarding,
        icon: const Icon(Icons.person_add_alt_1_rounded),
        label: const Text('Onboard Tenant'),
        backgroundColor: AppTheme.brandIndigo,
        foregroundColor: Colors.white,
      ),
      body: PremiumBackground(
        child: RefreshIndicator(
          onRefresh: _loadDashboard,
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 20),
            children: [
              PremiumCard(
                padding: const EdgeInsets.fromLTRB(16, 16, 16, 14),
                child: Container(
                  decoration: BoxDecoration(
                    gradient: const LinearGradient(
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                      colors: [
                        Color(0xFF4F46E5),
                        Color(0xFF312E81),
                      ],
                    ),
                    borderRadius: BorderRadius.circular(16),
                  ),
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Welcome back,',
                        style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                              color: Colors.white.withValues(alpha: 0.92),
                            ),
                      ),
                      const SizedBox(height: 2),
                      Text(
                        userName,
                        style: Theme.of(context)
                            .textTheme
                            .headlineMedium
                            ?.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                            ),
                      ),
                      const SizedBox(height: 12),
                      Row(
                        children: [
                          Expanded(
                            child: _InlineStat(
                              label: 'Earnings',
                              value: _formatInr(_dashboard?.totalEarnings ?? 0),
                            ),
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: _InlineStat(
                              label: 'Pending',
                              value: _formatInr(_dashboard?.pendingPayout ?? 0),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 10),
              if (_loading) ...[
                const Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(child: CircularProgressIndicator()),
                ),
              ] else if (_error != null) ...[
                PremiumCard(
                  child: Text(
                    _error!,
                    style: Theme.of(context).textTheme.bodySmall?.copyWith(
                          color: const Color(0xFFB42344),
                        ),
                  ),
                ),
              ] else if (_dashboard != null) ...[
                Row(
                  children: [
                    Expanded(
                      child: _MetricTile(
                        label: 'Total Tenants',
                        value: _dashboard!.totalTenants.toString(),
                        icon: Icons.storefront,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _MetricTile(
                        label: 'Unread',
                        value: _unreadNotifications.toString(),
                        icon: Icons.notifications_active,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: _MetricTile(
                        label: 'Commissions',
                        value: _dashboard!.pendingCommissions.toString(),
                        icon: Icons.receipt_long,
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: _MetricTile(
                        label: 'Payout Due',
                        value: _formatInr(_dashboard!.pendingPayout),
                        icon: Icons.account_balance_wallet,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                PremiumCard(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Quick Access',
                        style: Theme.of(context).textTheme.titleLarge?.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                      ),
                      const SizedBox(height: 4),
                      Text(
                        'Tap a module to open and continue work.',
                        style: Theme.of(context).textTheme.bodySmall?.copyWith(
                              color: AppTheme.textSecondary,
                            ),
                      ),
                      const SizedBox(height: 12),
                      GridView.count(
                        crossAxisCount: 2,
                        crossAxisSpacing: 10,
                        mainAxisSpacing: 10,
                        childAspectRatio: 1.28,
                        shrinkWrap: true,
                        physics: const NeverScrollableScrollPhysics(),
                        children: [
                          _QuickActionTile(
                            icon: Icons.account_balance_wallet_outlined,
                            label: 'Commissions',
                            subtitle: 'History & payout status',
                            onTap: _openCommissions,
                          ),
                          _QuickActionTile(
                            icon: Icons.account_circle_outlined,
                            label: 'My Profile',
                            subtitle: 'Personal and KYC details',
                            onTap: _openProfile,
                          ),
                          _QuickActionTile(
                            icon: Icons.notifications_active_outlined,
                            label: 'Notifications',
                            subtitle: _unreadNotifications > 0
                                ? '$_unreadNotifications unread alerts'
                                : 'No unread alerts',
                            badgeText: _unreadNotifications > 0
                                ? (_unreadNotifications > 99
                                    ? '99+'
                                    : _unreadNotifications.toString())
                                : null,
                            onTap: _openNotifications,
                          ),
                          _QuickActionTile(
                            icon: Icons.groups_2_outlined,
                            label: 'My Tenants',
                            subtitle: 'View and manage tenants',
                            onTap: _openTenants,
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                PremiumCard(
                  child: Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      _InsightChip(
                        icon: Icons.rocket_launch_outlined,
                        label: '${_dashboard!.totalTenants} tenants onboarded',
                      ),
                      _InsightChip(
                        icon: Icons.notifications_none,
                        label: _unreadNotifications > 0
                            ? '$_unreadNotifications pending notifications'
                            : 'Inbox is clear',
                      ),
                      _InsightChip(
                        icon: Icons.request_quote_outlined,
                        label: _dashboard!.pendingPayout > 0
                            ? 'Payout is ready to request'
                            : 'No payout pending',
                      ),
                      _InsightChip(
                        icon: Icons.receipt_long_outlined,
                        label: _dashboard!.pendingCommissions > 0
                            ? '${_dashboard!.pendingCommissions} commissions waiting'
                            : 'No pending commissions',
                      ),
                    ],
                  ),
                ),
                const SizedBox(height: 10),
                GradientButton(
                  onPressed: _dashboard!.pendingPayout > 0 && !_requestingPayout
                      ? _requestPayout
                      : null,
                  child: Row(
                    mainAxisAlignment: MainAxisAlignment.center,
                    children: [
                      const Icon(Icons.send, color: Colors.white, size: 18),
                      const SizedBox(width: 8),
                      Text(
                        _requestingPayout ? 'Requesting...' : 'Request Payout',
                        style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                              color: Colors.white,
                              fontWeight: FontWeight.w700,
                            ),
                      ),
                    ],
                  ),
                ),
              ] else ...[
                PremiumCard(
                  child: Text(
                    'No data available.',
                    style: Theme.of(context).textTheme.bodyMedium,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }

  String _formatInr(double value) {
    return '₹${value.toStringAsFixed(2)}';
  }
}

class _MetricTile extends StatelessWidget {
  final String label;
  final String value;
  final IconData icon;

  const _MetricTile({
    required this.label,
    required this.value,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return PremiumCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: const Color(0x144F46E5),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: AppTheme.brandIndigo, size: 18),
          ),
          const SizedBox(height: 10),
          Text(
            label,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: AppTheme.textSecondary,
                ),
          ),
          const SizedBox(height: 4),
          Text(
            value,
            style: Theme.of(context).textTheme.titleLarge?.copyWith(
                  color: AppTheme.textPrimary,
                  fontWeight: FontWeight.w700,
                ),
          ),
        ],
      ),
    );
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
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 9),
      decoration: BoxDecoration(
        color: Colors.white.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            label,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: Colors.white.withValues(alpha: 0.8),
                ),
          ),
          const SizedBox(height: 2),
          Text(
            value,
            style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  color: Colors.white,
                  fontWeight: FontWeight.w700,
                ),
          ),
        ],
      ),
    );
  }
}

class _QuickActionTile extends StatelessWidget {
  final IconData icon;
  final String label;
  final String subtitle;
  final String? badgeText;
  final VoidCallback onTap;

  const _QuickActionTile({
    required this.icon,
    required this.label,
    required this.subtitle,
    this.badgeText,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: Colors.transparent,
      child: InkWell(
        borderRadius: BorderRadius.circular(18),
        onTap: onTap,
        child: Container(
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 10),
          decoration: BoxDecoration(
            borderRadius: BorderRadius.circular(18),
            border: Border.all(color: AppTheme.cardBorder),
            gradient: const LinearGradient(
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
              colors: [Color(0xFFFDFDFF), Color(0xFFF7F8FF)],
            ),
          ),
          child: Stack(
            children: [
              Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Container(
                    width: 34,
                    height: 34,
                    decoration: BoxDecoration(
                      color: const Color(0x154F46E5),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Icon(icon, color: AppTheme.brandIndigo, size: 18),
                  ),
                  const SizedBox(height: 10),
                  Text(
                    label,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                          fontWeight: FontWeight.w700,
                        ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    subtitle,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                ],
              ),
              if (badgeText != null)
                Positioned(
                  right: 0,
                  top: 0,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 6,
                      vertical: 2,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0xFFE11D48),
                      borderRadius: BorderRadius.circular(10),
                    ),
                    child: Text(
                      badgeText!,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 10,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}

class _InsightChip extends StatelessWidget {
  final IconData icon;
  final String label;

  const _InsightChip({
    required this.icon,
    required this.label,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 7),
      decoration: BoxDecoration(
        color: const Color(0x144F46E5),
        borderRadius: BorderRadius.circular(10),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 14, color: AppTheme.brandIndigo),
          const SizedBox(width: 6),
          Text(
            label,
            style: Theme.of(context).textTheme.bodySmall?.copyWith(
                  color: AppTheme.textPrimary,
                  fontWeight: FontWeight.w600,
                ),
          ),
        ],
      ),
    );
  }
}
