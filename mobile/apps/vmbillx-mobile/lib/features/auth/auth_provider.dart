import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;

import '../../core/config/app_config.dart';
import '../../core/storage/session_storage.dart';

enum AuthStatus { loading, authenticated, unauthenticated }

class AuthProvider extends ChangeNotifier {
  AuthStatus _status = AuthStatus.loading;
  bool _submitting = false;
  bool _refreshingSession = false;
  bool _switchingTenant = false;
  String? _error;
  String? _token;
  Map<String, dynamic>? _user;
  Map<String, dynamic>? _session;

  final SessionStorage _storage = SessionStorage();

  AuthStatus get status => _status;
  bool get submitting => _submitting;
  bool get refreshingSession => _refreshingSession;
  bool get switchingTenant => _switchingTenant;
  String? get error => _error;
  String? get token => _token;
  Map<String, dynamic>? get user => _user;
  Map<String, dynamic>? get session => _session;

  String get userName {
    final name = _readString(_user?['name']);
    if (name.isNotEmpty) return name;
    final email = _readString(_user?['username']).isNotEmpty
        ? _readString(_user?['username'])
        : _readString(_user?['email']);
    return email.isNotEmpty ? email : 'VM BillX User';
  }

  String get userEmail {
    final email = _readString(_user?['username']).isNotEmpty
        ? _readString(_user?['username'])
        : _readString(_user?['email']);
    return email;
  }

  String get userRole => _readString(_user?['role']).toUpperCase();

  String get activeTenantId {
    final fromSession = _readString(_session?['activeTenantId']);
    if (fromSession.isNotEmpty) return fromSession;
    return _readString(_user?['activeTenantId']);
  }

  List<Map<String, dynamic>> get tenants {
    final dynamic list = _session?['tenants'] ?? _user?['tenants'];
    if (list is! List) return const [];

    return list
        .whereType<Map>()
        .map((row) => Map<String, dynamic>.from(row))
        .where((row) => _readString(row['tenantId']).isNotEmpty)
        .toList();
  }

  Future<void> bootstrap() async {
    _status = AuthStatus.loading;
    _error = null;
    notifyListeners();

    try {
      final storedToken = await _storage.getToken();
      final storedUser = await _storage.getUser();
      final storedSession = await _storage.getSession();

      if ((storedToken ?? '').isEmpty ||
          storedUser == null ||
          storedUser.isEmpty) {
        _setUnauthenticated();
        return;
      }

      _token = storedToken;
      _user = storedUser;
      _session = storedSession ?? <String, dynamic>{};
      _status = AuthStatus.authenticated;
      notifyListeners();

      await refreshSession(silent: true, allowOfflineFallback: true);
    } catch (_) {
      await _setUnauthenticated(clearStorage: true);
    }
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

      if (_isUnauthorized(response.statusCode)) {
        _error =
            await _parseApiError(response, fallback: 'Invalid credentials');
        return false;
      }

      if (response.statusCode < 200 || response.statusCode >= 300) {
        _error = await _parseApiError(response, fallback: 'Login failed');
        return false;
      }

      final payload = _decodePayload(response.body);
      await _applyAuthPayload(payload, persist: true);
      return true;
    } on AuthAccessException catch (e) {
      _error = e.message;
      await _setUnauthenticated(clearStorage: true);
      return false;
    } on AuthApiException catch (e) {
      _error = e.message;
      return false;
    } catch (_) {
      _error = 'Network error. Please verify API connectivity.';
      return false;
    } finally {
      _submitting = false;
      notifyListeners();
    }
  }

  Future<bool> refreshSession({
    bool silent = false,
    bool allowOfflineFallback = false,
  }) async {
    final currentToken = _token;
    if ((currentToken ?? '').isEmpty) return false;

    if (!silent) {
      _refreshingSession = true;
      _error = null;
      notifyListeners();
    }

    try {
      final response = await http.get(
        Uri.parse('${AppConfig.apiBaseUrl}/auth/session'),
        headers: _authHeaders(currentToken!),
      );

      if (_isUnauthorized(response.statusCode)) {
        await _setUnauthenticated(clearStorage: true);
        return false;
      }

      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw AuthApiException(
          await _parseApiError(response, fallback: 'Failed to refresh session'),
        );
      }

      final payload = _decodePayload(response.body);
      await _applyAuthPayload(payload, persist: true);
      if (silent) notifyListeners();
      return true;
    } on AuthAccessException catch (e) {
      _error = e.message;
      await _setUnauthenticated(clearStorage: true);
      return false;
    } catch (_) {
      if (!allowOfflineFallback) {
        _error = 'Unable to refresh session right now.';
      }
      return allowOfflineFallback;
    } finally {
      if (!silent) {
        _refreshingSession = false;
        notifyListeners();
      }
    }
  }

  Future<bool> switchTenant(String tenantId) async {
    final requestedTenantId = tenantId.trim();
    if (requestedTenantId.isEmpty ||
        requestedTenantId == activeTenantId ||
        _switchingTenant) {
      return false;
    }

    final currentToken = _token;
    if ((currentToken ?? '').isEmpty) {
      await _setUnauthenticated(clearStorage: true);
      return false;
    }

    _switchingTenant = true;
    _error = null;
    notifyListeners();

    try {
      final response = await http.post(
        Uri.parse('${AppConfig.apiBaseUrl}/auth/switch-tenant'),
        headers: {
          ..._authHeaders(currentToken!),
          'Content-Type': 'application/json',
        },
        body: jsonEncode({
          'tenantId': requestedTenantId,
          'portal': 'mobile',
        }),
      );

      if (_isUnauthorized(response.statusCode)) {
        await _setUnauthenticated(clearStorage: true);
        return false;
      }

      if (response.statusCode < 200 || response.statusCode >= 300) {
        throw AuthApiException(
          await _parseApiError(response, fallback: 'Unable to switch business'),
        );
      }

      final payload = _decodePayload(response.body);
      await _applyAuthPayload(payload, persist: true);
      return true;
    } on AuthAccessException catch (e) {
      _error = e.message;
      return false;
    } on AuthApiException catch (e) {
      _error = e.message;
      return false;
    } catch (_) {
      _error = 'Unable to switch business right now.';
      return false;
    } finally {
      _switchingTenant = false;
      notifyListeners();
    }
  }

  Future<void> logout() async {
    await _setUnauthenticated(clearStorage: true);
  }

  void clearError() {
    _error = null;
    notifyListeners();
  }

  Future<void> _applyAuthPayload(
    Map<String, dynamic> payload, {
    required bool persist,
  }) async {
    final accessToken = _readString(payload['access_token']);
    final dynamic userData = payload['user'];
    final dynamic sessionData = payload['session'];

    if (accessToken.isEmpty) {
      throw AuthApiException('Login response is missing access token.');
    }
    if (userData is! Map) {
      throw AuthApiException('Login response is missing user details.');
    }

    final user = Map<String, dynamic>.from(userData);
    final session = sessionData is Map
        ? Map<String, dynamic>.from(sessionData)
        : <String, dynamic>{
            'activeTenantId': user['activeTenantId'],
            'activeTenantRole': user['activeTenantRole'],
            'tenants': user['tenants'] ?? const <Map<String, dynamic>>[],
            'products': user['products'] ?? const <String>[],
          };

    if (!_canAccessVmbillx(user, session)) {
      throw AuthAccessException(
        'Access denied. Use VM Sales Mobile for sales accounts.',
      );
    }

    _token = accessToken;
    _user = user;
    _session = session;
    _status = AuthStatus.authenticated;
    _error = null;

    if (persist) {
      await _storage.saveSession(
        token: accessToken,
        user: user,
        session: session,
      );
    }
  }

  bool _canAccessVmbillx(
    Map<String, dynamic> user,
    Map<String, dynamic> session,
  ) {
    final role = _readString(user['role']).toUpperCase();
    if (role == 'SALES_EXECUTIVE') return false;
    if (role == 'SUPER_ADMIN') return true;

    final products = <String>{
      ..._readStringList(user['products']),
      ..._readStringList(session['products']),
    };
    if (products.contains('vmbillx')) return true;

    final activeTenantRole = _readString(
      session['activeTenantRole'] ?? user['activeTenantRole'],
    ).toUpperCase();
    if (activeTenantRole.startsWith('TENANT_')) return true;

    return false;
  }

  Future<void> _setUnauthenticated({bool clearStorage = false}) async {
    if (clearStorage) {
      await _storage.clear();
    }
    _token = null;
    _user = null;
    _session = null;
    _submitting = false;
    _refreshingSession = false;
    _switchingTenant = false;
    _status = AuthStatus.unauthenticated;
    _error = null;
    notifyListeners();
  }

  Map<String, dynamic> _decodePayload(String raw) {
    if (raw.isEmpty) {
      return <String, dynamic>{};
    }
    final dynamic parsed = jsonDecode(raw);
    if (parsed is Map<String, dynamic>) return parsed;
    if (parsed is Map) return Map<String, dynamic>.from(parsed);
    throw AuthApiException('Invalid API response.');
  }

  Future<String> _parseApiError(
    http.Response response, {
    required String fallback,
  }) async {
    if (response.body.isEmpty) return fallback;
    try {
      final payload = _decodePayload(response.body);
      final message = payload['message'];
      if (message is List) {
        return message.map((row) => row.toString()).join(', ');
      }
      if (message != null) return message.toString();
      return fallback;
    } catch (_) {
      return fallback;
    }
  }

  Map<String, String> _authHeaders(String token) {
    return {'Authorization': 'Bearer $token'};
  }

  bool _isUnauthorized(int statusCode) {
    return statusCode == 401 || statusCode == 403;
  }

  String _readString(dynamic value) {
    if (value == null) return '';
    return value.toString().trim();
  }

  Set<String> _readStringList(dynamic value) {
    if (value is! List) return <String>{};
    return value
        .map((entry) => entry.toString().trim().toLowerCase())
        .where((entry) => entry.isNotEmpty)
        .toSet();
  }
}

class AuthApiException implements Exception {
  final String message;

  AuthApiException(this.message);

  @override
  String toString() => message;
}

class AuthAccessException implements Exception {
  final String message;

  AuthAccessException(this.message);

  @override
  String toString() => message;
}
