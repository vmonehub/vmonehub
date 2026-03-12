import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../core/config/app_config.dart';

class TenantsService {
  Future<List<Map<String, dynamic>>> fetchSalesTenants({
    required String token,
    required String salesId,
  }) async {
    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/$salesId/tenants'),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw TenantsApiException('Failed to load tenants');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! List) return [];
    return payload
        .whereType<Map>()
        .map((row) => Map<String, dynamic>.from(row))
        .toList();
  }

  Future<Map<String, dynamic>> fetchTenantDetail({
    required String token,
    required String tenantId,
  }) async {
    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/tenants/$tenantId'),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw TenantsApiException('Failed to load tenant details');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw TenantsApiException('Invalid tenant details response');
    }
    return payload;
  }

  Future<List<Map<String, dynamic>>> fetchTenantPayments({
    required String token,
    required String tenantId,
  }) async {
    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/tenants/$tenantId/payments'),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw TenantsApiException('Failed to load payment history');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! List) return [];
    return payload
        .whereType<Map>()
        .map((row) => Map<String, dynamic>.from(row))
        .toList();
  }

  Future<List<Map<String, dynamic>>> fetchPlans() async {
    final response = await http.get(Uri.parse('${AppConfig.apiBaseUrl}/plans'));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw TenantsApiException('Failed to load plans');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! List) return [];
    return payload
        .whereType<Map>()
        .map((row) => Map<String, dynamic>.from(row))
        .toList();
  }

  Future<List<Map<String, dynamic>>> fetchStates({
    required String token,
  }) async {
    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/states'),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw TenantsApiException('Failed to load states');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! List) return [];
    return payload
        .whereType<Map>()
        .map((row) => Map<String, dynamic>.from(row))
        .toList();
  }

  Future<List<Map<String, dynamic>>> fetchCities({
    required String token,
    required String stateCode,
  }) async {
    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/cities/$stateCode'),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw TenantsApiException('Failed to load cities');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) return [];
    final dynamic cities = payload['cities'];
    if (cities is! List) return [];
    return cities
        .whereType<Map>()
        .map((row) => Map<String, dynamic>.from(row))
        .toList();
  }

  Future<Map<String, dynamic>> updateTenant({
    required String token,
    required String tenantId,
    required Map<String, dynamic> body,
  }) async {
    final response = await http.patch(
      Uri.parse('${AppConfig.apiBaseUrl}/tenants/$tenantId'),
      headers: {
        ..._authHeaders(token),
        'Content-Type': 'application/json',
      },
      body: jsonEncode(body),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw TenantsApiException(await parseApiError(response));
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw TenantsApiException('Invalid update response');
    }
    return payload;
  }

  Future<String> parseApiError(http.Response response) async {
    if (response.body.isEmpty) return 'Request failed';
    try {
      final payload = jsonDecode(response.body);
      if (payload is Map<String, dynamic>) {
        final message = payload['message'];
        if (message is List) {
          return message.map((e) => e.toString()).join(', ');
        }
        if (message != null) return message.toString();
      }
      return 'Request failed';
    } catch (_) {
      return response.body;
    }
  }

  void _throwIfUnauthorized(http.Response response) {
    if (response.statusCode == 401 || response.statusCode == 403) {
      throw const TenantsUnauthorizedException();
    }
  }

  Map<String, String> _authHeaders(String token) {
    return {'Authorization': 'Bearer $token'};
  }
}

class TenantsApiException implements Exception {
  final String message;

  TenantsApiException(this.message);

  @override
  String toString() => message;
}

class TenantsUnauthorizedException implements Exception {
  const TenantsUnauthorizedException();
}
