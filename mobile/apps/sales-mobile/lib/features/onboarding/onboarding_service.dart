import 'dart:convert';

import 'package:http/http.dart' as http;

import '../../core/config/app_config.dart';

class OnboardingService {
  Future<List<Map<String, dynamic>>> fetchPlans() async {
    final response = await http.get(Uri.parse('${AppConfig.apiBaseUrl}/plans'));
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw OnboardingApiException('Failed to load plans');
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
      throw OnboardingApiException('Failed to load states');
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
      throw OnboardingApiException('Failed to load cities');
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

  Future<Map<String, dynamic>?> fetchPincodeDetails({
    required String pincode,
    String? token,
  }) async {
    final normalized = pincode.replaceAll(RegExp(r'[^0-9]'), '');
    if (normalized.length != 6) return null;

    final headers = <String, String>{};
    if ((token ?? '').isNotEmpty) {
      headers.addAll(_authHeaders(token!));
    }

    final response = await http.get(
      Uri.parse('${AppConfig.apiBaseUrl}/master/pincode/$normalized'),
      headers: headers,
    );
    _throwIfUnauthorized(response);
    if (response.statusCode == 404) return null;
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw OnboardingApiException('Failed to fetch pincode details');
    }

    final dynamic payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) return null;
    return payload;
  }

  Future<Map<String, dynamic>> generateQuotation({
    required String token,
    required String businessName,
    required String contactPerson,
    required String email,
    required String phone,
    required String address,
    required String gstin,
    required String planId,
    required String region,
    required bool hasGst,
  }) async {
    final response = await http.post(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/quotation/generate'),
      headers: {
        ..._authHeaders(token),
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'businessName': businessName,
        'contactPerson': contactPerson,
        'email': email,
        'phone': phone,
        'address': address,
        if (gstin.isNotEmpty) 'gstin': gstin,
        'planId': planId,
        'region': region,
        'addOnIds': const <String>[],
        'hasGST': hasGst,
        'termYears': 1,
      }),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw OnboardingApiException(await parseApiError(response));
    }
    final payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw OnboardingApiException('Invalid quotation response');
    }
    return payload;
  }

  Future<Map<String, dynamic>> createPaymentRequest({
    required String token,
    required String salesId,
    required String actorRole,
    required String businessName,
    required String email,
    required String phone,
    required String gstin,
    required String planId,
    required String region,
    required Map<String, dynamic> quotation,
  }) async {
    final pricing = quotation['pricing'];
    final quotationNumber = (quotation['quotationNumber'] ?? '').toString();
    if (pricing is! Map<String, dynamic> || quotationNumber.isEmpty) {
      throw OnboardingApiException('Quotation is missing');
    }

    final response = await http.post(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/payment/create'),
      headers: {
        ..._authHeaders(token),
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'quotationNumber': quotationNumber,
        'businessName': businessName,
        'contactEmail': email,
        'contactPhone': phone,
        'amount': _toDouble(pricing['subtotal']),
        'gstAmount': _toDouble(pricing['gst']),
        'totalAmount': _toDouble(pricing['total']),
        'salesId': salesId,
        'metadata': {
          'type': 'TENANT_ONBOARDING',
          'onboardingSource': 'SALES',
          'createdByRole': actorRole,
          'planId': planId,
          'addOnIds': const <String>[],
          'region': region,
          if (gstin.isNotEmpty) 'gstin': gstin,
        },
      }),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw OnboardingApiException(await parseApiError(response));
    }
    final payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw OnboardingApiException('Invalid payment response');
    }
    return payload;
  }

  Future<Map<String, dynamic>> markPaymentPaid({
    required String token,
    required String paymentId,
    required String method,
  }) async {
    final response = await http.post(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/payment/$paymentId/mark-paid'),
      headers: {
        ..._authHeaders(token),
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'paymentMethod': method,
        'transactionId': '$method-${DateTime.now().millisecondsSinceEpoch}',
      }),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw OnboardingApiException(await parseApiError(response));
    }
    final payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw OnboardingApiException('Invalid payment status response');
    }
    return payload;
  }

  Future<Map<String, dynamic>> registerTenant({
    required String token,
    required String salesId,
    required String name,
    required String contactPerson,
    required String businessType,
    required String phone,
    required String email,
    required String password,
    required String region,
    required String locality,
    required String state,
    required String stateCode,
    required String city,
    required String street,
    required String pincode,
    required String gstin,
    required bool isTrial,
    required String planId,
    Map<String, dynamic>? quotation,
    Map<String, dynamic>? paymentRequest,
  }) async {
    final response = await http.post(
      Uri.parse('${AppConfig.apiBaseUrl}/sales/register-tenant'),
      headers: {
        ..._authHeaders(token),
        'Content-Type': 'application/json',
      },
      body: jsonEncode({
        'salesId': salesId,
        'name': name,
        'contactPerson': contactPerson,
        'businessType': businessType,
        'phone': phone,
        'planId': isTrial ? null : planId,
        'isTrial': isTrial,
        'email': email,
        'password': password,
        'region': region,
        'paymentRequestId': paymentRequest?['id'],
        'quotationNumber':
            paymentRequest?['quotationNumber'] ?? quotation?['quotationNumber'],
        'addOnIds': const <String>[],
        'street': street,
        'locality': locality,
        'city': city,
        'state': state,
        'stateCode': stateCode,
        'pincode': pincode,
        if (gstin.isNotEmpty) 'gstin': gstin,
      }),
    );
    _throwIfUnauthorized(response);
    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw OnboardingApiException(await parseApiError(response));
    }
    final payload = jsonDecode(response.body);
    if (payload is! Map<String, dynamic>) {
      throw OnboardingApiException('Invalid onboarding response');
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
      throw const OnboardingUnauthorizedException();
    }
  }

  Map<String, String> _authHeaders(String token) {
    return {'Authorization': 'Bearer $token'};
  }

  double _toDouble(dynamic value) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '0') ?? 0;
  }
}

class OnboardingApiException implements Exception {
  final String message;

  OnboardingApiException(this.message);

  @override
  String toString() => message;
}

class OnboardingUnauthorizedException implements Exception {
  const OnboardingUnauthorizedException();
}
