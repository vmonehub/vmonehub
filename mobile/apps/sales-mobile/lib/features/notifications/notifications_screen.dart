import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../auth/auth_provider.dart';
import '../tenants/tenant_detail_screen.dart';
import 'notifications_service.dart';

class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  final _service = NotificationsService();

  bool _loading = true;
  bool _markingAll = false;
  String? _error;

  int _unreadCount = 0;
  int _total = 0;
  List<Map<String, dynamic>> _items = [];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadNotifications();
    });
  }

  Future<void> _loadNotifications() async {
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
      final payload = await _service.fetchNotifications(token: token);
      final items = payload['items'];
      setState(() {
        _items = items is List
            ? items
                .whereType<Map>()
                .map((row) => Map<String, dynamic>.from(row))
                .toList()
            : [];
        _unreadCount = _toInt(payload['unreadCount']);
        _total = _toInt(payload['total']);
      });
    } on NotificationsUnauthorizedException {
      await auth.logout();
      return;
    } on NotificationsApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to load notifications.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
        });
      }
    }
  }

  Future<void> _markAsRead(String id) async {
    if (id.isEmpty) return;

    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }

    try {
      final payload = await _service.markRead(token: token, notificationId: id);
      final updated = payload['updated'] == true;
      final unreadFromApi = _toInt(payload['unreadCount']);

      if (updated) {
        setState(() {
          _items = _items.map((item) {
            if ((item['id'] ?? '').toString() == id) {
              return {
                ...item,
                'isRead': true,
                'readAt': DateTime.now().toIso8601String(),
              };
            }
            return item;
          }).toList();
          _unreadCount = unreadFromApi;
        });
      }
    } on NotificationsUnauthorizedException {
      await auth.logout();
    } catch (_) {}
  }

  Future<void> _markAllAsRead() async {
    if (_unreadCount <= 0 || _markingAll) return;

    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }

    setState(() {
      _markingAll = true;
    });
    try {
      final payload = await _service.markAllRead(token: token);
      final unreadFromApi = _toInt(payload['unreadCount']);
      setState(() {
        _items = _items
            .map((item) => {
                  ...item,
                  'isRead': true,
                  'readAt': DateTime.now().toIso8601String(),
                })
            .toList();
        _unreadCount = unreadFromApi;
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('All notifications marked as read.')),
      );
    } on NotificationsUnauthorizedException {
      await auth.logout();
    } on NotificationsApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to mark all notifications as read.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _markingAll = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Notifications'),
        actions: [
          IconButton(
            tooltip: 'Refresh',
            onPressed: _loading ? null : _loadNotifications,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: RefreshIndicator(
        onRefresh: _loadNotifications,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            _SummaryCard(total: _total, unread: _unreadCount),
            const SizedBox(height: 10),
            SizedBox(
              height: 44,
              child: ElevatedButton(
                onPressed:
                    (_markingAll || _unreadCount <= 0) ? null : _markAllAsRead,
                child: _markingAll
                    ? const SizedBox(
                        width: 16,
                        height: 16,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Mark All Read'),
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
            ] else if (_items.isEmpty) ...[
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(12),
                  child: Text('No notifications available.'),
                ),
              ),
            ] else ...[
              ..._items.map((item) => _NotificationTile(
                    item: item,
                    onRead: () => _markAsRead((item['id'] ?? '').toString()),
                    onOpenTenant: () async {
                      final entityType =
                          (item['entityType'] ?? '').toString().toUpperCase();
                      final tenantId = (item['entityId'] ?? '').toString();
                      if (entityType != 'TENANT' || tenantId.isEmpty) return;
                      final navigator = Navigator.of(context);
                      await _markAsRead((item['id'] ?? '').toString());
                      if (!mounted) return;
                      await navigator.push(
                        MaterialPageRoute(
                          builder: (_) =>
                              TenantDetailScreen(tenantId: tenantId),
                        ),
                      );
                    },
                  )),
            ],
          ],
        ),
      ),
    );
  }

  int _toInt(dynamic value) {
    if (value is num) return value.toInt();
    return int.tryParse(value?.toString() ?? '0') ?? 0;
  }
}

class _SummaryCard extends StatelessWidget {
  final int total;
  final int unread;

  const _SummaryCard({required this.total, required this.unread});

  @override
  Widget build(BuildContext context) {
    return Card(
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Row(
          mainAxisAlignment: MainAxisAlignment.spaceAround,
          children: [
            _Cell(label: 'Total', value: '$total'),
            _Cell(label: 'Unread', value: '$unread'),
          ],
        ),
      ),
    );
  }
}

class _Cell extends StatelessWidget {
  final String label;
  final String value;

  const _Cell({required this.label, required this.value});

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Text(
          value,
          style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
        ),
        Text(label, style: const TextStyle(color: Colors.black54)),
      ],
    );
  }
}

class _NotificationTile extends StatelessWidget {
  final Map<String, dynamic> item;
  final VoidCallback onRead;
  final VoidCallback onOpenTenant;

  const _NotificationTile({
    required this.item,
    required this.onRead,
    required this.onOpenTenant,
  });

  @override
  Widget build(BuildContext context) {
    final title = (item['title'] ?? 'Notification').toString();
    final message = (item['message'] ?? '').toString();
    final kind = (item['kind'] ?? '').toString();
    final createdAt = (item['createdAt'] ?? '').toString();
    final entityType = (item['entityType'] ?? '').toString().toUpperCase();
    final entityId = (item['entityId'] ?? '').toString();
    final isRead = item['isRead'] == true;

    return Card(
      color: isRead ? null : Colors.blue.shade50,
      margin: const EdgeInsets.only(bottom: 10),
      child: ListTile(
        onTap: () {
          if (!isRead) {
            onRead();
          }
        },
        title: Text(
          isRead ? title : '$title • Unread',
          style: TextStyle(
            fontWeight: isRead ? FontWeight.w600 : FontWeight.w700,
          ),
        ),
        subtitle: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SizedBox(height: 4),
            Text(message),
            const SizedBox(height: 4),
            Text('Type: $kind'),
            if (createdAt.isNotEmpty) Text(_formatDateTime(createdAt)),
            if (entityType == 'TENANT' && entityId.isNotEmpty)
              TextButton(
                onPressed: onOpenTenant,
                child: const Text('Open Tenant'),
              ),
          ],
        ),
      ),
    );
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
