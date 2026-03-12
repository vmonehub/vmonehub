import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../../core/config/app_config.dart';
import '../../core/storage/session_storage.dart';

enum AuthStatus { loading, authenticated, unauthenticated }

class AuthProvider extends ChangeNotifier {
  AuthStatus _status = AuthStatus.loading;
  bool _submitting = false;
  String? _error;
  String? _token;
  Map<String, dynamic>? _user;

  final SessionStorage _storage = SessionStorage();

  AuthStatus get status => _status;
  bool get submitting => _submitting;
  String? get error => _error;
  String? get token => _token;
  Map<String, dynamic>? get user => _user;

  Future<void> bootstrap() async {
    _status = AuthStatus.loading;
    notifyListeners();

    try {
      final storedToken = await _storage.getToken();
      final storedUser = await _storage.getUser();

      if (storedToken != null &&
          storedToken.isNotEmpty &&
          storedUser != null &&
          storedUser.isNotEmpty) {
        _token = storedToken;
        _user = storedUser;
        _status = AuthStatus.authenticated;
      } else {
        _status = AuthStatus.unauthenticated;
      }
    } catch (_) {
      _status = AuthStatus.unauthenticated;
    }
    notifyListeners();
  }

  Future<bool> login({
    required String email,
    required String password,
    String? tenantId,
  }) async {
    _submitting = true;
    _error = null;
    notifyListeners();

    try {
      final response = await http.post(
        Uri.parse('${AppConfig.apiBaseUrl}/auth/login'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'email': email.trim(),
          'password': password.trim(),
          'portal': 'mobile',
          if ((tenantId ?? '').trim().isNotEmpty) 'tenantId': tenantId!.trim(),
        }),
      );

      final dynamic payload =
          response.body.isNotEmpty ? jsonDecode(response.body) : {};

      if (response.statusCode < 200 || response.statusCode >= 300) {
        _error = _extractError(payload, fallback: 'Login failed');
        return false;
      }

      final dynamic accessToken =
          payload is Map ? payload['access_token'] : null;
      final dynamic user = payload is Map ? payload['user'] : null;

      if (accessToken == null || accessToken.toString().isEmpty) {
        _error = 'Login response is missing access token.';
        return false;
      }
      if (user is! Map) {
        _error = 'Login response is missing user details.';
        return false;
      }
      if ((user['role'] ?? '').toString().toUpperCase() != 'SALES_EXECUTIVE') {
        _error = 'Access denied. This app is for sales executives.';
        return false;
      }

      final userMap = Map<String, dynamic>.from(user);
      _token = accessToken.toString();
      _user = userMap;
      await _storage.saveSession(token: _token!, user: userMap);
      _status = AuthStatus.authenticated;
      return true;
    } catch (_) {
      _error = 'Network error. Please verify API connectivity.';
      return false;
    } finally {
      _submitting = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    await _storage.clear();
    _token = null;
    _user = null;
    _error = null;
    _status = AuthStatus.unauthenticated;
    notifyListeners();
  }

  String _extractError(dynamic payload, {required String fallback}) {
    if (payload is Map) {
      final message = payload['message'];
      if (message is List) {
        return message.map((e) => e.toString()).join(', ');
      }
      if (message != null) return message.toString();
    }
    return fallback;
  }
}
