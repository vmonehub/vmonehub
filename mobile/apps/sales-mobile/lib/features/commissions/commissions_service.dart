import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../core/config/app_config.dart';

class CommissionsService {
  Future<Map<String, dynamic>> fetchHistory({
    required String token,
    required String userId,
  }) async {
    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/$userId/dashboard'),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw CommissionsApiException('Failed to load commission history');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw CommissionsApiException('Invalid commission history response');
    }
    return payload;
  }

  void _throwIfUnauthorized(http.Response response) {
    if (response.statusCode == 401 || response.statusCode == 403) {
      throw const CommissionsUnauthorizedException();
    }
  }

  Map<String, String> _authHeaders(String token) {
    return {'Authorization': 'Bearer $token'};
  }
}

class CommissionsApiException implements Exception {
  final String message;

  CommissionsApiException(this.message);

  @override
  String toString() => message;
}

class CommissionsUnauthorizedException implements Exception {
  const CommissionsUnauthorizedException();
}
