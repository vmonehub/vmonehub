import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../core/config/app_config.dart';
import 'models/sales_dashboard.dart';

class DashboardService {
  Future<SalesDashboard> fetchDashboard({
    required String token,
    required String userId,
  }) async {
    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/$userId/dashboard'),
      headers: _authHeaders(token),
    );
    if (response.statusCode == 401 || response.statusCode == 403) {
      throw const DashboardUnauthorizedException();
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw DashboardApiException('Failed to load dashboard');
    }
    final payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw DashboardApiException('Invalid dashboard response');
    }
    return SalesDashboard.fromJson(payload);
  }

  Future<int> fetchUnreadCount({required String token}) async {
    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/notifications/unread-count'),
      headers: _authHeaders(token),
    );
    if (response.statusCode == 401 || response.statusCode == 403) {
      throw const DashboardUnauthorizedException();
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw DashboardApiException('Failed to load notifications');
    }
    final payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) return 0;
    final dynamic unread = payload['unreadCount'];
    if (unread is num) return unread.toInt();
    return int.tryParse(unread?.toString() ?? '0') ?? 0;
  }

  Future<void> requestPayout({
    required String token,
    required double amount,
  }) async {
    final response = await http.post(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/payouts/request'),
      headers: {..._authHeaders(token), 'Content-Type': 'application/json'},
      body: jsonEncode({'amount': amount}),
    );
    if (response.statusCode == 401 || response.statusCode == 403) {
      throw const DashboardUnauthorizedException();
    }
    if (response.statusCode < 200 || response.statusCode >= 300) {
      final dynamic payload =
          response.body.isNotEmpty ? jsonDecode(response.body) : null;
      final message = payload is Map<String, dynamic>
          ? payload['message']?.toString()
          : null;
      throw DashboardApiException(message ?? 'Failed to request payout');
    }
  }

  Map<String, String> _authHeaders(String token) {
    return {'Authorization': 'Bearer $token'};
  }
}

class DashboardApiException implements Exception {
  final String message;

  DashboardApiException(this.message);

  @override
  String toString() => message;
}

class DashboardUnauthorizedException implements Exception {
  const DashboardUnauthorizedException();
}
