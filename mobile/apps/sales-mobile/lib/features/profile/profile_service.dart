import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../core/config/app_config.dart';

class ProfileService {
  Future<Map<String, dynamic>> fetchProfile({
    required String token,
    required String userId,
  }) async {
    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/$userId/dashboard'),
      headers: _authHeaders(token),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ProfileApiException('Failed to load profile');
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw ProfileApiException('Invalid profile response');
    }
    return payload;
  }

  Future<Map<String, dynamic>> updateProfile({
    required String token,
    required String salesId,
    required String name,
    required String email,
    required String phone,
  }) async {
    final response = await http.patch(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/executive/$salesId/profile'),
      headers: {
        ..._authHeaders(token),
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'name': name.trim(),
        'email': email.trim().toLowerCase(),
        'phone': phone.trim(),
      }),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ProfileApiException(await parseApiError(response));
    }
    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw ProfileApiException('Invalid profile update response');
    }
    return payload;
  }

  Future<void> changePassword({
    required String token,
    required String salesId,
    required String newPassword,
  }) async {
    final response = await http.patch(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/executive/$salesId/password'),
      headers: {
        ..._authHeaders(token),
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'password': newPassword,
      }),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ProfileApiException(await parseApiError(response));
    }
  }

  Future<Map<String, dynamic>> uploadProfileImage({
    required String token,
    required String salesId,
    required String filePath,
  }) async {
    final request = http.MultipartRequest(
      'PATCH',
      Uri.parse('${AppConfig.apiBaseUrl}/sales/executive/$salesId/image'),
    );
    request.headers.addAll(_authHeaders(token));
    request.files.add(
      await http.MultipartFile.fromPath('profileImage', filePath),
    );

    final streamed = await request.send();
    final response = await http.Response.fromStream(streamed);
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw ProfileApiException(await parseApiError(response));
    }
    final dynamic payload =
        response.body.isEmpty ? <String, dynamic>{} : jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw ProfileApiException('Invalid image upload response');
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
      throw const ProfileUnauthorizedException();
    }
  }

  Map<String, String> _authHeaders(String token) {
    return {'Authorization': 'Bearer $token'};
  }
}

class ProfileApiException implements Exception {
  final String message;

  ProfileApiException(this.message);

  @override
  String toString() => message;
}

class ProfileUnauthorizedException implements Exception {
  const ProfileUnauthorizedException();
}
