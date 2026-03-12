import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../core/config/app_config.dart';

class NotificationsService {
  Future<Map<String, dynamic>> fetchNotifications({
    required String token,
    bool includeRead = true,
    int limit = 200,
    int offset = 0,
  }) async {
    final response = await http.get(
      Uri.parse(
        '${AppConfig.apiBaseUrl}/notifications?includeRead=${includeRead ? 'true' : 'false'}&limit=$limit&offset=$offset',
      ),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw NotificationsApiException('Failed to load notifications');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw NotificationsApiException('Invalid notifications response');
    }
    return payload;
  }

  Future<Map<String, dynamic>> fetchUnreadCount({
    required String token,
  }) async {
    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/notifications/unread-count'),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw NotificationsApiException('Failed to load unread count');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw NotificationsApiException('Invalid unread count response');
    }
    return payload;
  }

  Future<Map<String, dynamic>> markRead({
    required String token,
    required String notificationId,
  }) async {
    final response = await http.post(
      Uri.parse('${AppConfig.apiBaseUrl}/notifications/$notificationId/read'),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw NotificationsApiException('Failed to mark notification as read');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw NotificationsApiException('Invalid mark-read response');
    }
    return payload;
  }

  Future<Map<String, dynamic>> markAllRead({
    required String token,
  }) async {
    final response = await http.post(
      Uri.parse('${AppConfig.apiBaseUrl}/notifications/read-all'),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw NotificationsApiException('Failed to mark all as read');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw NotificationsApiException('Invalid mark-all response');
    }
    return payload;
  }

  void _throwIfUnauthorized(http.Response response) {
    if (response.statusCode == 401 || response.statusCode == 403) {
      throw const NotificationsUnauthorizedException();
    }
  }

  Map<String, String> _authHeaders(String token) {
    return {'Authorization': 'Bearer $token'};
  }
}

class NotificationsApiException implements Exception {
  final String message;

  NotificationsApiException(this.message);

  @override
  String toString() => message;
}

class NotificationsUnauthorizedException implements Exception {
  const NotificationsUnauthorizedException();
}
