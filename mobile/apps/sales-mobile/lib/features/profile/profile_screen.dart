import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';
import 'package:provider/provider.dart';

import '../../core/config/app_config.dart';
import '../auth/auth_provider.dart';
import 'profile_service.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _service = ProfileService();
  final _picker = ImagePicker();

  final _nameController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();

  bool _loading = true;
  bool _editing = false;
  bool _saving = false;
  bool _changingPassword = false;
  bool _uploadingImage = false;
  String? _error;

  Map<String, dynamic>? _profile;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadProfile();
    });
  }

  @override
  void dispose() {
    _nameController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    super.dispose();
  }

  Future<void> _loadProfile() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    final userId = (auth.user?['id'] ?? '').toString();
    if (token == null || token.isEmpty || userId.isEmpty) {
      await auth.logout();
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    try {
      final payload = await _service.fetchProfile(token: token, userId: userId);
      setState(() {
        _profile = payload;
      });
      _nameController.text = (payload['name'] ?? '').toString();
      _emailController.text = (payload['email'] ?? '').toString();
      _phoneController.text = (payload['phone'] ?? '').toString();
    } on ProfileUnauthorizedException {
      await auth.logout();
      return;
    } on ProfileApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to load profile.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _loading = false;
        });
      }
    }
  }

  Future<void> _saveProfile() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    final salesId = (_profile?['id'] ?? '').toString();
    if (token == null || token.isEmpty || salesId.isEmpty) return;

    if (_nameController.text.trim().isEmpty ||
        _emailController.text.trim().isEmpty ||
        _phoneController.text.trim().isEmpty) {
      setState(() {
        _error = 'Name, email and phone are required.';
      });
      return;
    }

    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final updated = await _service.updateProfile(
        token: token,
        salesId: salesId,
        name: _nameController.text.trim(),
        email: _emailController.text.trim(),
        phone: _phoneController.text.trim(),
      );

      setState(() {
        _profile = {
          ...?_profile,
          ...updated,
        };
        _editing = false;
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profile updated successfully.')),
      );
      await _loadProfile();
    } on ProfileUnauthorizedException {
      await auth.logout();
    } on ProfileApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to update profile.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _saving = false;
        });
      }
    }
  }

  Future<void> _changePassword() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    final salesId = (_profile?['id'] ?? '').toString();
    if (token == null || token.isEmpty || salesId.isEmpty) return;

    final newPassword = _passwordController.text.trim();
    final confirmPassword = _confirmPasswordController.text.trim();

    if (newPassword.length < 8) {
      setState(() {
        _error = 'Password must be at least 8 characters.';
      });
      return;
    }
    if (newPassword != confirmPassword) {
      setState(() {
        _error = 'Passwords do not match.';
      });
      return;
    }

    setState(() {
      _changingPassword = true;
      _error = null;
    });
    try {
      await _service.changePassword(
        token: token,
        salesId: salesId,
        newPassword: newPassword,
      );
      _passwordController.clear();
      _confirmPasswordController.clear();
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Password changed successfully.')),
      );
    } on ProfileUnauthorizedException {
      await auth.logout();
    } on ProfileApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to change password.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _changingPassword = false;
        });
      }
    }
  }

  Future<void> _pickAndUploadImage() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    final salesId = (_profile?['id'] ?? '').toString();
    if (token == null || token.isEmpty || salesId.isEmpty) return;

    final file = await _picker.pickImage(
      source: ImageSource.gallery,
      imageQuality: 88,
      maxWidth: 1600,
      maxHeight: 1600,
    );
    if (file == null) return;

    setState(() {
      _uploadingImage = true;
      _error = null;
    });
    try {
      final updated = await _service.uploadProfileImage(
        token: token,
        salesId: salesId,
        filePath: file.path,
      );
      setState(() {
        _profile = {
          ...?_profile,
          ...updated,
        };
      });
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Profile image updated.')),
      );
      await _loadProfile();
    } on ProfileUnauthorizedException {
      await auth.logout();
    } on ProfileApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to upload profile image.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _uploadingImage = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final profile = _profile;
    final name = (profile?['name'] ?? 'Sales Executive').toString();
    final employeeId = (profile?['employeeId'] ?? 'N/A').toString();
    final totalTenants = profile?['activations'] is List
        ? (profile?['activations'] as List).length
        : 0;
    final profileImage = (profile?['profileImage'] ?? '').toString();
    final profileImageUrl = _resolveImageUrl(profileImage);

    return Scaffold(
      appBar: AppBar(
        title: const Text('My Profile'),
        actions: [
          IconButton(
            tooltip: _editing ? 'Cancel' : 'Edit',
            onPressed: _saving
                ? null
                : () {
                    setState(() {
                      _editing = !_editing;
                      _error = null;
                      if (!_editing && profile != null) {
                        _nameController.text =
                            (profile['name'] ?? '').toString();
                        _emailController.text =
                            (profile['email'] ?? '').toString();
                        _phoneController.text =
                            (profile['phone'] ?? '').toString();
                      }
                    });
                  },
            icon: Icon(_editing ? Icons.close : Icons.edit),
          ),
          IconButton(
            tooltip: 'Refresh',
            onPressed: _loading ? null : _loadProfile,
            icon: const Icon(Icons.refresh),
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _loadProfile,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  if (_error != null)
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
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        children: [
                          Stack(
                            alignment: Alignment.center,
                            children: [
                              CircleAvatar(
                                radius: 44,
                                backgroundColor: Colors.indigo.shade50,
                                backgroundImage: profileImageUrl.isNotEmpty
                                    ? NetworkImage(profileImageUrl)
                                    : null,
                                child: profileImageUrl.isEmpty
                                    ? const Icon(Icons.person, size: 42)
                                    : null,
                              ),
                              if (_uploadingImage)
                                const Positioned.fill(
                                  child: Center(
                                    child: CircularProgressIndicator(),
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          Text(
                            name,
                            style: const TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text('Employee ID: $employeeId'),
                          Text('Onboarded Tenants: $totalTenants'),
                          const SizedBox(height: 10),
                          OutlinedButton.icon(
                            onPressed:
                                _uploadingImage ? null : _pickAndUploadImage,
                            icon: const Icon(Icons.camera_alt),
                            label: const Text('Change Profile Image'),
                          ),
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Text(
                            'Profile Details',
                            style: TextStyle(fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _nameController,
                            enabled: _editing,
                            decoration: const InputDecoration(
                              labelText: 'Name',
                              border: OutlineInputBorder(),
                            ),
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _emailController,
                            enabled: _editing,
                            keyboardType: TextInputType.emailAddress,
                            decoration: const InputDecoration(
                              labelText: 'Email',
                              border: OutlineInputBorder(),
                            ),
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _phoneController,
                            enabled: _editing,
                            keyboardType: TextInputType.phone,
                            decoration: const InputDecoration(
                              labelText: 'Phone',
                              border: OutlineInputBorder(),
                            ),
                          ),
                          if (_editing) ...[
                            const SizedBox(height: 10),
                            SizedBox(
                              height: 46,
                              child: ElevatedButton(
                                onPressed: _saving ? null : _saveProfile,
                                child: _saving
                                    ? const SizedBox(
                                        width: 16,
                                        height: 16,
                                        child: CircularProgressIndicator(
                                          strokeWidth: 2,
                                        ),
                                      )
                                    : const Text('Save Profile'),
                              ),
                            ),
                          ],
                        ],
                      ),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          const Text(
                            'Change Password',
                            style: TextStyle(fontWeight: FontWeight.w700),
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _passwordController,
                            obscureText: true,
                            decoration: const InputDecoration(
                              labelText: 'New Password',
                              border: OutlineInputBorder(),
                            ),
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _confirmPasswordController,
                            obscureText: true,
                            decoration: const InputDecoration(
                              labelText: 'Confirm New Password',
                              border: OutlineInputBorder(),
                            ),
                          ),
                          const SizedBox(height: 10),
                          SizedBox(
                            height: 46,
                            child: ElevatedButton(
                              onPressed:
                                  _changingPassword ? null : _changePassword,
                              child: _changingPassword
                                  ? const SizedBox(
                                      width: 16,
                                      height: 16,
                                      child: CircularProgressIndicator(
                                        strokeWidth: 2,
                                      ),
                                    )
                                  : const Text('Update Password'),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
    );
  }

  String _resolveImageUrl(String raw) {
    final trimmed = raw.trim();
    if (trimmed.isEmpty) return '';

    if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
      return trimmed;
    }

    // Backward compatibility for malformed backend path with spaces.
    final normalized = trimmed.replaceAll(RegExp(r'\s+'), '');
    if (normalized.startsWith('/')) {
      return '${AppConfig.apiBaseUrl}$normalized';
    }
    return '${AppConfig.apiBaseUrl}/$normalized';
  }
}
