import 'package:flutter/material.dart';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';
import 'dart:convert';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _tenantController = TextEditingController();
  bool _loading = false;
  String? _error;
  String? _success;

  static const String _apiBaseUrl = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://localhost:4000',
  );

  Future<void> _login() async {
    final email = _emailController.text.trim();
    final password = _passwordController.text.trim();
    final tenantId = _tenantController.text.trim();

    if (email.isEmpty || password.isEmpty) {
      setState(() {
        _error = 'Email and password are required.';
        _success = null;
      });
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
      _success = null;
    });

    try {
      final response = await http.post(
        Uri.parse('$_apiBaseUrl/auth/login'),
        headers: {'Content-Type': 'application/json'},
        body: jsonEncode({
          'email': email,
          'password': password,
          'portal': 'mobile',
          if (tenantId.isNotEmpty) 'tenantId': tenantId,
        }),
      );

      final dynamic payload = response.body.isNotEmpty
          ? jsonDecode(response.body)
          : {};

      if (response.statusCode < 200 || response.statusCode >= 300) {
        final dynamic message = payload is Map ? payload['message'] : null;
        final String resolvedMessage = message is List
            ? message.map((e) => e.toString()).join(', ')
            : (message?.toString() ?? 'Login failed');
        setState(() {
          _error = resolvedMessage;
          _success = null;
        });
        return;
      }

      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('token', (payload['access_token'] ?? '').toString());
      await prefs.setString('user', jsonEncode(payload['user'] ?? {}));

      final dynamic session = payload['session'];
      final String activeTenantId = session is Map
          ? (session['activeTenantId'] ?? '').toString()
          : '';
      final int tenantCount = session is Map && session['tenantIds'] is List
          ? (session['tenantIds'] as List).length
          : 0;

      setState(() {
        _success = activeTenantId.isEmpty
            ? 'Login successful. Global session is ready.'
            : 'Login successful. Active tenant: $activeTenantId ($tenantCount tenants available).';
      });
    } catch (_) {
      setState(() {
        _error = 'Network error. Please verify API connectivity.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
        });
      }
    }
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _tenantController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(24.0),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              const Text(
                'VMBillX Mobile',
                style: TextStyle(fontSize: 32, fontWeight: FontWeight.bold),
              ),
              const SizedBox(height: 12),
              const Text(
                'Global Login (Web + Mobile)',
                style: TextStyle(fontSize: 14, color: Colors.black54),
              ),
              const SizedBox(height: 48),
              TextField(
                controller: _emailController,
                decoration: const InputDecoration(
                  labelText: 'Email',
                  border: OutlineInputBorder(),
                ),
                keyboardType: TextInputType.emailAddress,
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _passwordController,
                decoration: const InputDecoration(
                  labelText: 'Password',
                  border: OutlineInputBorder(),
                ),
                obscureText: true,
              ),
              const SizedBox(height: 16),
              TextField(
                controller: _tenantController,
                decoration: const InputDecoration(
                  labelText: 'Tenant ID (optional)',
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 20),
              if (_error != null) ...[
                Text(
                  _error!,
                  style: const TextStyle(color: Colors.red),
                ),
                const SizedBox(height: 12),
              ],
              if (_success != null) ...[
                Text(
                  _success!,
                  style: const TextStyle(color: Colors.green),
                ),
                const SizedBox(height: 12),
              ],
              SizedBox(
                width: double.infinity,
                height: 48,
                child: ElevatedButton(
                  onPressed: _loading ? null : _login,
                  child: Text(_loading ? 'Signing In...' : 'Login'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
