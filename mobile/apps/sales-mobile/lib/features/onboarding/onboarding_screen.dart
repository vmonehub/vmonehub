import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../core/theme/app_theme.dart';
import '../../core/widgets/gradient_button.dart';
import '../../core/widgets/premium_background.dart';
import '../../core/widgets/premium_card.dart';
import '../auth/auth_provider.dart';
import 'onboarding_service.dart';

class OnboardingScreen extends StatefulWidget {
  final String salesId;

  const OnboardingScreen({super.key, required this.salesId});

  @override
  State<OnboardingScreen> createState() => _OnboardingScreenState();
}

class _OnboardingScreenState extends State<OnboardingScreen> {
  final _service = OnboardingService();
  final _formKey = GlobalKey<FormState>();

  final _businessNameController = TextEditingController();
  final _contactPersonController = TextEditingController();
  final _emailController = TextEditingController();
  final _phoneController = TextEditingController();
  final _streetController = TextEditingController();
  final _localityController = TextEditingController();
  final _pincodeController = TextEditingController();
  final _gstinController = TextEditingController();
  final _passwordController = TextEditingController();

  int _currentStep = 0;
  bool _busy = false;
  String? _error;
  bool _pincodeLookupBusy = false;
  String? _pincodeLookupError;
  String? _pincodeLookupMessage;
  String _lastResolvedPincode = '';
  int _pincodeLookupRequestId = 0;

  List<Map<String, dynamic>> _plans = [];
  List<Map<String, dynamic>> _states = [];
  List<Map<String, dynamic>> _cities = [];

  String? _selectedPlanId;
  String _selectedBusinessType = 'RETAIL';
  String _selectedRegion = 'RURAL';
  bool _hasGst = false;
  String? _selectedStateCode;
  String? _selectedStateName;
  String? _selectedCity;

  Map<String, dynamic>? _quotation;
  Map<String, dynamic>? _paymentRequest;

  static const List<String> _stepTitles = [
    'Business Details',
    'Plan Selection',
    'Quotation',
    'Payment',
    'Activation',
  ];

  @override
  void initState() {
    super.initState();
    _pincodeController.addListener(_handlePincodeInputChanged);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      _loadBootstrapData();
    });
  }

  @override
  void dispose() {
    _businessNameController.dispose();
    _contactPersonController.dispose();
    _emailController.dispose();
    _phoneController.dispose();
    _streetController.dispose();
    _localityController.dispose();
    _pincodeController.removeListener(_handlePincodeInputChanged);
    _pincodeController.dispose();
    _gstinController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _loadBootstrapData() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      final plans = await _service.fetchPlans();
      final states = await _service.fetchStates(token: token);
      final trialPlan = plans.firstWhere(
        (row) => (row['name'] ?? '').toString().toLowerCase() == 'trial',
        orElse: () => plans.isNotEmpty ? plans.first : <String, dynamic>{},
      );
      setState(() {
        _plans = plans;
        _states = states;
        _selectedPlanId = trialPlan['id']?.toString();
      });
      _handlePincodeInputChanged();
    } on OnboardingUnauthorizedException {
      await auth.logout();
    } on OnboardingApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to load onboarding data.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
        });
      }
    }
  }

  Future<void> _loadCities(
    String stateCode, {
    String? preferredCity,
    int? pincodeRequestId,
  }) async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }

    try {
      final cities = await _service.fetchCities(
        token: token,
        stateCode: stateCode,
      );
      if (!mounted) return;
      if (pincodeRequestId != null &&
          pincodeRequestId != _pincodeLookupRequestId) {
        return;
      }
      final cityHint = (preferredCity ?? '').trim();
      final matchedCity =
          cityHint.isEmpty ? null : _findCityFromLookup(cities, cityHint);
      final matchedCityName = (matchedCity?['name'] ?? '').toString();
      final matchedRegion =
          (matchedCity?['regionType'] ?? '').toString().toUpperCase();
      setState(() {
        _cities = cities;
        _selectedCity = matchedCityName.isEmpty ? null : matchedCityName;
        if (matchedRegion == 'RURAL' ||
            matchedRegion == 'SEMI_URBAN' ||
            matchedRegion == 'URBAN') {
          _selectedRegion = matchedRegion;
        }
      });
    } on OnboardingUnauthorizedException {
      await auth.logout();
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _cities = [];
      });
    }
  }

  void _handlePincodeInputChanged() {
    final digitsOnly =
        _pincodeController.text.replaceAll(RegExp(r'[^0-9]'), '');
    final normalized =
        digitsOnly.length > 6 ? digitsOnly.substring(0, 6) : digitsOnly;
    if (_pincodeController.text != normalized) {
      _pincodeController.value = TextEditingValue(
        text: normalized,
        selection: TextSelection.collapsed(offset: normalized.length),
      );
      return;
    }

    if (normalized.length < 6) {
      _pincodeLookupRequestId += 1;
      _lastResolvedPincode = '';
      if (_pincodeLookupBusy ||
          _pincodeLookupError != null ||
          _pincodeLookupMessage != null) {
        setState(() {
          _pincodeLookupBusy = false;
          _pincodeLookupError = null;
          _pincodeLookupMessage = null;
        });
      }
      return;
    }

    if (normalized == _lastResolvedPincode || _states.isEmpty) return;
    _resolvePincodeDetails(normalized);
  }

  Future<void> _resolvePincodeDetails(String pincode) async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }

    final requestId = ++_pincodeLookupRequestId;
    if (mounted) {
      setState(() {
        _pincodeLookupBusy = true;
        _pincodeLookupError = null;
        _pincodeLookupMessage = null;
      });
    }

    try {
      final details = await _service.fetchPincodeDetails(
        pincode: pincode,
        token: token,
      );
      if (!mounted || requestId != _pincodeLookupRequestId) return;
      if (details == null || details.isEmpty) {
        setState(() {
          _pincodeLookupBusy = false;
          _pincodeLookupError =
              'Pincode details not found. Select state and city manually.';
          _pincodeLookupMessage = null;
        });
        return;
      }

      final stateCodeHint = _extractLookupText([
        details['gstStateCode'],
        details['stateCode'],
      ]);
      final stateNameHint = _extractLookupText([
        details['stateName'],
        details['state'],
      ]);
      final cityHint = _extractLookupText([
        details['district'],
        details['city'],
      ]);
      final localityHint = _extractLookupText([
        details['officeName'],
        details['locality'],
      ]);

      final matchedState = _findStateFromLookup(stateCodeHint, stateNameHint);
      if (matchedState == null) {
        setState(() {
          _pincodeLookupBusy = false;
          _pincodeLookupError =
              'Unable to map this pincode to configured states.';
          _pincodeLookupMessage = null;
        });
        return;
      }

      final resolvedStateCode = (matchedState['gstCode'] ?? '').toString();
      final resolvedStateName = (matchedState['name'] ?? '').toString();

      setState(() {
        _selectedStateCode = resolvedStateCode;
        _selectedStateName = resolvedStateName;
        _selectedCity = null;
      });

      await _loadCities(
        resolvedStateCode,
        preferredCity: cityHint,
        pincodeRequestId: requestId,
      );
      if (!mounted || requestId != _pincodeLookupRequestId) return;

      if (_localityController.text.trim().isEmpty && localityHint.isNotEmpty) {
        _localityController.text = localityHint;
      }

      final cityAutoSelected = (_selectedCity ?? '').isNotEmpty;
      setState(() {
        _lastResolvedPincode = pincode;
        _pincodeLookupBusy = false;
        _pincodeLookupError = null;
        _pincodeLookupMessage = cityAutoSelected
            ? 'Address auto-filled from pincode.'
            : 'State auto-filled. Select city manually if needed.';
      });
    } on OnboardingUnauthorizedException {
      await auth.logout();
    } catch (_) {
      if (!mounted || requestId != _pincodeLookupRequestId) return;
      setState(() {
        _pincodeLookupBusy = false;
        _pincodeLookupError =
            'Unable to fetch pincode details now. Please enter manually.';
        _pincodeLookupMessage = null;
      });
    }
  }

  String _extractLookupText(List<dynamic> values) {
    for (final value in values) {
      final text = (value ?? '').toString().trim();
      if (text.isNotEmpty) return text;
    }
    return '';
  }

  String _normalizeLookupToken(String value) {
    return value.trim().toUpperCase().replaceAll(RegExp(r'[^A-Z0-9]'), '');
  }

  Map<String, dynamic>? _findStateFromLookup(
    String stateCodeHint,
    String stateNameHint,
  ) {
    final codeDigits = stateCodeHint.replaceAll(RegExp(r'[^0-9]'), '');
    final trimmedCodeDigits =
        codeDigits.length > 2 ? codeDigits.substring(0, 2) : codeDigits;
    final normalizedCode =
        trimmedCodeDigits.isEmpty ? '' : trimmedCodeDigits.padLeft(2, '0');
    if (normalizedCode.isNotEmpty) {
      final byCode = _states.where((row) {
        final code = (row['gstCode'] ?? '').toString().padLeft(2, '0');
        return code == normalizedCode;
      });
      if (byCode.isNotEmpty) return byCode.first;
    }

    final normalizedStateName = _normalizeLookupToken(stateNameHint);
    if (normalizedStateName.isEmpty) return null;

    final byName = _states.where((row) {
      final stateName = _normalizeLookupToken((row['name'] ?? '').toString());
      if (stateName.isEmpty) return false;
      return stateName == normalizedStateName ||
          stateName.contains(normalizedStateName) ||
          normalizedStateName.contains(stateName);
    });
    if (byName.isEmpty) return null;
    return byName.first;
  }

  Map<String, dynamic>? _findCityFromLookup(
    List<Map<String, dynamic>> cities,
    String cityHint,
  ) {
    final normalizedHint = _normalizeLookupToken(cityHint);
    if (normalizedHint.isEmpty) return null;

    final exact = cities.where((row) {
      final cityName = _normalizeLookupToken((row['name'] ?? '').toString());
      return cityName == normalizedHint;
    });
    if (exact.isNotEmpty) return exact.first;

    final fuzzy = cities.where((row) {
      final cityName = _normalizeLookupToken((row['name'] ?? '').toString());
      if (cityName.isEmpty) return false;
      return cityName.contains(normalizedHint) ||
          normalizedHint.contains(cityName);
    });
    if (fuzzy.isNotEmpty) return fuzzy.first;

    return null;
  }

  bool get _isTrialPlan {
    if (_selectedPlanId == null) return false;
    final selected = _plans.firstWhere(
      (row) => row['id']?.toString() == _selectedPlanId,
      orElse: () => <String, dynamic>{},
    );
    return (selected['name'] ?? '').toString().toLowerCase() == 'trial';
  }

  String get _paymentStatus {
    return (_paymentRequest?['status'] ?? '').toString().toUpperCase();
  }

  bool get _isPaymentCompleted =>
      _paymentStatus == 'PAID' || _paymentStatus == 'VERIFIED';

  String get _activeStepTitle {
    final safeIndex = _currentStep.clamp(0, _stepTitles.length - 1);
    return _stepTitles[safeIndex];
  }

  double get _flowProgress {
    return ((_currentStep + 1) / _stepTitles.length).clamp(0.0, 1.0).toDouble();
  }

  StepState _stepState(int stepIndex) {
    if (_currentStep > stepIndex) return StepState.complete;
    if (_currentStep == stepIndex) return StepState.editing;
    return StepState.indexed;
  }

  Future<void> _onContinue() async {
    switch (_currentStep) {
      case 0:
        if (_validateBusinessStep()) {
          setState(() => _currentStep = 1);
        }
        break;
      case 1:
        if ((_selectedPlanId ?? '').isEmpty) {
          setState(() => _error = 'Please select a plan.');
          return;
        }
        setState(() => _currentStep = 2);
        break;
      case 2:
        if (_quotation == null) {
          await _generateQuotation();
          return;
        }
        setState(() => _currentStep = 3);
        break;
      case 3:
        if (_isTrialPlan) {
          setState(() => _currentStep = 4);
          return;
        }
        if (_paymentRequest == null) {
          await _createPaymentRequest();
          return;
        }
        if (!_isPaymentCompleted) {
          setState(() {
            _error = 'Payment is pending. Mark payment as paid to continue.';
          });
          return;
        }
        setState(() => _currentStep = 4);
        break;
      case 4:
        await _activateTenant();
        break;
    }
  }

  void _onCancel() {
    if (_busy) return;
    if (_currentStep == 0) {
      Navigator.of(context).pop();
      return;
    }
    setState(() {
      _error = null;
      _currentStep -= 1;
    });
  }

  bool _validateBusinessStep() {
    final email = _emailController.text.trim();
    final phone =
        _phoneController.text.trim().replaceAll(RegExp(r'[^0-9+]'), '');
    final pincode = _pincodeController.text.trim();
    final gstin = _gstinController.text.trim().toUpperCase();

    if (_businessNameController.text.trim().isEmpty ||
        _contactPersonController.text.trim().isEmpty ||
        email.isEmpty ||
        phone.isEmpty ||
        _streetController.text.trim().isEmpty ||
        _localityController.text.trim().isEmpty ||
        (_selectedStateCode ?? '').isEmpty ||
        (_selectedStateName ?? '').isEmpty ||
        (_selectedCity ?? '').isEmpty ||
        pincode.isEmpty) {
      setState(() {
        _error = 'Please fill all required business and address fields.';
      });
      return false;
    }

    if (!RegExp(r'^[0-9]{6}$').hasMatch(pincode)) {
      setState(() {
        _error = 'Pincode must be exactly 6 digits.';
      });
      return false;
    }

    final validPhone = RegExp(r'^(?:\+91)?[6-9][0-9]{9}$').hasMatch(phone) ||
        RegExp(r'^[6-9][0-9]{9}$').hasMatch(phone);
    if (!validPhone) {
      setState(() {
        _error = 'Phone number must be a valid Indian mobile number.';
      });
      return false;
    }

    if (_hasGst) {
      if (gstin.isEmpty) {
        setState(() {
          _error = 'GSTIN is required when GST is enabled.';
        });
        return false;
      }
      if (!RegExp(r'^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$')
          .hasMatch(gstin)) {
        setState(() {
          _error = 'GSTIN format is invalid.';
        });
        return false;
      }
      final statePrefix = gstin.substring(0, 2);
      if (_selectedStateCode != null && statePrefix != _selectedStateCode) {
        setState(() {
          _error =
              'GSTIN state code ($statePrefix) must match selected state code ($_selectedStateCode).';
        });
        return false;
      }
    }

    setState(() => _error = null);
    return true;
  }

  Future<void> _generateQuotation() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
    });

    try {
      if (_isTrialPlan) {
        setState(() {
          _quotation = {
            'quotationNumber': 'TRIAL-${DateTime.now().millisecondsSinceEpoch}',
            'quotationDate': DateTime.now().toIso8601String(),
            'validUntil':
                DateTime.now().add(const Duration(days: 7)).toIso8601String(),
            'pricing': {
              'subtotal': 0,
              'gst': 0,
              'total': 0,
              'plan': {'name': 'Trial'},
            },
          };
          _currentStep = 3;
        });
        return;
      }

      final quotation = await _service.generateQuotation(
        token: token,
        businessName: _businessNameController.text.trim(),
        contactPerson: _contactPersonController.text.trim(),
        email: _emailController.text.trim(),
        phone: _phoneController.text.trim(),
        address:
            '${_streetController.text.trim()}, ${_localityController.text.trim()}, ${_selectedCity ?? ''}, ${_selectedStateName ?? ''} ${_pincodeController.text.trim()}',
        gstin: _gstinController.text.trim().toUpperCase(),
        planId: _selectedPlanId!,
        region: _selectedRegion,
        hasGst: _hasGst,
      );
      setState(() {
        _quotation = quotation;
        _currentStep = 3;
      });
    } on OnboardingUnauthorizedException {
      await auth.logout();
    } on OnboardingApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to generate quotation.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
        });
      }
    }
  }

  Future<void> _createPaymentRequest() async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }
    if (_quotation == null) {
      setState(() {
        _error = 'Generate quotation first.';
      });
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final payment = await _service.createPaymentRequest(
        token: token,
        salesId: widget.salesId,
        actorRole: (auth.user?['role'] ?? '').toString(),
        businessName: _businessNameController.text.trim(),
        email: _emailController.text.trim(),
        phone: _phoneController.text.trim(),
        gstin: _gstinController.text.trim().toUpperCase(),
        planId: _selectedPlanId!,
        region: _selectedRegion,
        quotation: _quotation!,
      );
      setState(() {
        _paymentRequest = payment;
      });
    } on OnboardingUnauthorizedException {
      await auth.logout();
    } on OnboardingApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to create payment request.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
        });
      }
    }
  }

  Future<void> _markPaymentPaid(String method) async {
    final auth = context.read<AuthProvider>();
    final token = auth.token;
    final paymentId = (_paymentRequest?['id'] ?? '').toString();
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }
    if (paymentId.isEmpty) return;

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final updated = await _service.markPaymentPaid(
        token: token,
        paymentId: paymentId,
        method: method,
      );
      setState(() {
        _paymentRequest = updated;
      });
    } on OnboardingUnauthorizedException {
      await auth.logout();
    } on OnboardingApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to update payment status.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
        });
      }
    }
  }

  Future<void> _activateTenant() async {
    if ((_passwordController.text).trim().length < 6) {
      setState(() {
        _error = 'Password must be at least 6 characters.';
      });
      return;
    }

    final auth = context.read<AuthProvider>();
    final token = auth.token;
    if (token == null || token.isEmpty) {
      await auth.logout();
      return;
    }

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await _service.registerTenant(
        token: token,
        salesId: widget.salesId,
        name: _businessNameController.text.trim(),
        contactPerson: _contactPersonController.text.trim(),
        businessType: _selectedBusinessType,
        phone: _phoneController.text.trim(),
        email: _emailController.text.trim(),
        password: _passwordController.text.trim(),
        region: _selectedRegion,
        locality: _localityController.text.trim(),
        state: _selectedStateName ?? '',
        stateCode: _selectedStateCode ?? '',
        city: _selectedCity ?? '',
        street: _streetController.text.trim(),
        pincode: _pincodeController.text.trim(),
        gstin: _gstinController.text.trim().toUpperCase(),
        isTrial: _isTrialPlan,
        planId: _selectedPlanId ?? '',
        quotation: _quotation,
        paymentRequest: _paymentRequest,
      );

      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (_) => AlertDialog(
          title: const Text('Success'),
          content: Text(
            _isTrialPlan
                ? 'Trial tenant activated successfully.'
                : 'Tenant onboarded successfully.',
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.of(context).pop(),
              child: const Text('OK'),
            ),
          ],
        ),
      );
      if (!mounted) return;
      Navigator.of(context).pop(true);
    } on OnboardingUnauthorizedException {
      await auth.logout();
    } on OnboardingApiException catch (e) {
      setState(() {
        _error = e.message;
      });
    } catch (_) {
      setState(() {
        _error = 'Failed to activate tenant.';
      });
    } finally {
      if (mounted) {
        setState(() {
          _busy = false;
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final progressText =
        'Step ${_currentStep + 1} of ${_stepTitles.length} • ${(_flowProgress * 100).round()}% completed';

    return Scaffold(
      appBar: AppBar(title: const Text('Onboard Tenant')),
      body: PremiumBackground(
        child: AbsorbPointer(
          absorbing: _busy,
          child: Form(
            key: _formKey,
            child: Column(
              children: [
                Padding(
                  padding: const EdgeInsets.fromLTRB(16, 8, 16, 8),
                  child: PremiumCard(
                    padding: const EdgeInsets.fromLTRB(14, 14, 14, 12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            Container(
                              width: 36,
                              height: 36,
                              decoration: BoxDecoration(
                                color: const Color(0x164F46E5),
                                borderRadius: BorderRadius.circular(11),
                              ),
                              child: const Icon(
                                Icons.workspace_premium_outlined,
                                color: AppTheme.brandIndigo,
                                size: 20,
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    _activeStepTitle,
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleLarge
                                        ?.copyWith(fontWeight: FontWeight.w700),
                                  ),
                                  Text(
                                    'Premium tenant onboarding workflow',
                                    style: Theme.of(context)
                                        .textTheme
                                        .bodySmall
                                        ?.copyWith(
                                            color: AppTheme.textSecondary),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 12),
                        ClipRRect(
                          borderRadius: BorderRadius.circular(10),
                          child: LinearProgressIndicator(
                            minHeight: 8,
                            value: _flowProgress,
                            backgroundColor: const Color(0x1A4F46E5),
                            valueColor: const AlwaysStoppedAnimation<Color>(
                              AppTheme.brandIndigo,
                            ),
                          ),
                        ),
                        const SizedBox(height: 8),
                        Text(
                          progressText,
                          style:
                              Theme.of(context).textTheme.bodySmall?.copyWith(
                                    color: AppTheme.textSecondary,
                                  ),
                        ),
                      ],
                    ),
                  ),
                ),
                if (_error != null)
                  Padding(
                    padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                    child: PremiumCard(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 10,
                      ),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.error_outline,
                            color: Color(0xFFB42344),
                            size: 18,
                          ),
                          const SizedBox(width: 8),
                          Expanded(
                            child: Text(
                              _error!,
                              style: Theme.of(context)
                                  .textTheme
                                  .bodySmall
                                  ?.copyWith(color: const Color(0xFFB42344)),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.fromLTRB(8, 0, 8, 8),
                    child: PremiumCard(
                      padding: EdgeInsets.zero,
                      child: Theme(
                        data: Theme.of(context).copyWith(
                          colorScheme: Theme.of(context).colorScheme.copyWith(
                                primary: AppTheme.brandIndigo,
                              ),
                          canvasColor: Colors.transparent,
                        ),
                        child: Stepper(
                          currentStep: _currentStep,
                          onStepContinue: _onContinue,
                          onStepCancel: _onCancel,
                          controlsBuilder: (context, details) {
                            final continueLabel = switch (_currentStep) {
                              0 => 'Next',
                              1 => 'Next',
                              2 => _quotation == null
                                  ? 'Generate Quotation'
                                  : 'Next',
                              3 => _isTrialPlan
                                  ? 'Next'
                                  : _paymentRequest == null
                                      ? 'Create Payment'
                                      : _isPaymentCompleted
                                          ? 'Next'
                                          : 'Continue',
                              4 => 'Activate Tenant',
                              _ => 'Continue',
                            };

                            return Padding(
                              padding: const EdgeInsets.only(top: 10),
                              child: Row(
                                children: [
                                  Expanded(
                                    child: GradientButton(
                                      height: 44,
                                      onPressed:
                                          _busy ? null : details.onStepContinue,
                                      child: _busy
                                          ? const SizedBox(
                                              width: 18,
                                              height: 18,
                                              child: CircularProgressIndicator(
                                                strokeWidth: 2.2,
                                                color: Colors.white,
                                              ),
                                            )
                                          : Text(
                                              continueLabel,
                                              style: Theme.of(context)
                                                  .textTheme
                                                  .bodyLarge
                                                  ?.copyWith(
                                                    color: Colors.white,
                                                    fontWeight: FontWeight.w700,
                                                  ),
                                            ),
                                    ),
                                  ),
                                  const SizedBox(width: 10),
                                  TextButton(
                                    onPressed:
                                        _busy ? null : details.onStepCancel,
                                    child: Text(
                                        _currentStep == 0 ? 'Close' : 'Back'),
                                  ),
                                ],
                              ),
                            );
                          },
                          steps: [
                            Step(
                              title: const Text('Business'),
                              isActive: _currentStep >= 0,
                              state: _stepState(0),
                              content: _buildBusinessStep(),
                            ),
                            Step(
                              title: const Text('Plan'),
                              isActive: _currentStep >= 1,
                              state: _stepState(1),
                              content: _buildPlanStep(),
                            ),
                            Step(
                              title: const Text('Quotation'),
                              isActive: _currentStep >= 2,
                              state: _stepState(2),
                              content: _buildQuotationStep(),
                            ),
                            Step(
                              title: const Text('Payment'),
                              isActive: _currentStep >= 3,
                              state: _stepState(3),
                              content: _buildPaymentStep(),
                            ),
                            Step(
                              title: const Text('Activate'),
                              isActive: _currentStep >= 4,
                              state: _stepState(4),
                              content: _buildActivationStep(),
                            ),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildBusinessStep() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _buildStepContext(
          icon: Icons.storefront_outlined,
          title: 'Business Snapshot',
          description:
              'Collect verified business and address details. These fields are reused in quotation, payment, and activation.',
        ),
        const SizedBox(height: 12),
        TextFormField(
          controller: _businessNameController,
          decoration: const InputDecoration(
            labelText: 'Business Name *',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        TextFormField(
          controller: _contactPersonController,
          decoration: const InputDecoration(
            labelText: 'Contact Person *',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          key: ValueKey('business_type_$_selectedBusinessType'),
          initialValue: _selectedBusinessType,
          items: const [
            DropdownMenuItem(value: 'RETAIL', child: Text('Retail')),
            DropdownMenuItem(value: 'WHOLESALE', child: Text('Wholesale')),
            DropdownMenuItem(
              value: 'MANUFACTURING',
              child: Text('Manufacturing'),
            ),
            DropdownMenuItem(value: 'SERVICES', child: Text('Services')),
          ],
          onChanged: (value) {
            if (value == null) return;
            setState(() => _selectedBusinessType = value);
          },
          decoration: const InputDecoration(
            labelText: 'Business Type *',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        TextFormField(
          controller: _emailController,
          keyboardType: TextInputType.emailAddress,
          decoration: const InputDecoration(
            labelText: 'Email *',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        TextFormField(
          controller: _phoneController,
          keyboardType: TextInputType.phone,
          decoration: const InputDecoration(
            labelText: 'Phone *',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        TextFormField(
          controller: _streetController,
          decoration: const InputDecoration(
            labelText: 'Street *',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        TextFormField(
          controller: _localityController,
          decoration: const InputDecoration(
            labelText: 'Locality *',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        TextFormField(
          controller: _pincodeController,
          keyboardType: TextInputType.number,
          decoration: InputDecoration(
            labelText: 'Pincode *',
            hintText: 'Enter 6-digit pincode first',
            border: const OutlineInputBorder(),
            errorText: _pincodeLookupError,
            helperText:
                _pincodeLookupError == null ? _pincodeLookupMessage : null,
            suffixIcon: _pincodeLookupBusy
                ? const Padding(
                    padding: EdgeInsets.all(12),
                    child: SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                  )
                : null,
          ),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          key: ValueKey('state_$_selectedStateCode'),
          initialValue: _selectedStateCode,
          items: _states
              .map(
                (state) => DropdownMenuItem<String>(
                  value: (state['gstCode'] ?? '').toString(),
                  child: Text(
                    '${(state['name'] ?? '').toString()} (${(state['gstCode'] ?? '').toString()})',
                  ),
                ),
              )
              .toList(),
          onChanged: (value) {
            if (value == null || value.isEmpty) return;
            final state = _states.firstWhere(
              (row) => row['gstCode']?.toString() == value,
              orElse: () => <String, dynamic>{},
            );
            setState(() {
              _selectedStateCode = value;
              _selectedStateName = (state['name'] ?? '').toString();
              _selectedCity = null;
              _pincodeLookupError = null;
              _pincodeLookupMessage = null;
            });
            _loadCities(value);
          },
          decoration: const InputDecoration(
            labelText: 'State *',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          key: ValueKey('city_${_selectedStateCode}_$_selectedCity'),
          initialValue: _selectedCity,
          items: _cities
              .map(
                (city) => DropdownMenuItem<String>(
                  value: (city['name'] ?? '').toString(),
                  child: Text((city['name'] ?? '').toString()),
                ),
              )
              .toList(),
          onChanged: (value) {
            if (value == null || value.isEmpty) return;
            final city = _cities.firstWhere(
              (row) => row['name']?.toString() == value,
              orElse: () => <String, dynamic>{},
            );
            final region = (city['regionType'] ?? '').toString().toUpperCase();
            setState(() {
              _selectedCity = value;
              if (region == 'RURAL' ||
                  region == 'SEMI_URBAN' ||
                  region == 'URBAN') {
                _selectedRegion = region;
              }
            });
          },
          decoration: const InputDecoration(
            labelText: 'City *',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 8),
        SwitchListTile(
          value: _hasGst,
          onChanged: (value) {
            setState(() {
              _hasGst = value;
              if (!value) _gstinController.clear();
            });
          },
          title: const Text('Business Has GST'),
          contentPadding: EdgeInsets.zero,
        ),
        if (_hasGst) ...[
          const SizedBox(height: 6),
          TextFormField(
            controller: _gstinController,
            textCapitalization: TextCapitalization.characters,
            decoration: const InputDecoration(
              labelText: 'GSTIN *',
              border: OutlineInputBorder(),
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildPlanStep() {
    if (_plans.isEmpty) {
      return const Text('No plans available.');
    }
    final selectedPlan = _plans.firstWhere(
      (row) => row['id']?.toString() == _selectedPlanId,
      orElse: () => <String, dynamic>{},
    );
    final selectedPlanName = (selectedPlan['name'] ?? '').toString();
    final selectedPlanYearly = _toMoney(selectedPlan['yearlyPrice']);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _buildStepContext(
          icon: Icons.tune_outlined,
          title: 'Choose Plan and Region',
          description:
              'Plan and region control pricing and commission. Pick the right combination before generating quotation.',
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          key: ValueKey('region_$_selectedRegion'),
          initialValue: _selectedRegion,
          items: const [
            DropdownMenuItem(value: 'RURAL', child: Text('Rural')),
            DropdownMenuItem(value: 'SEMI_URBAN', child: Text('Semi Urban')),
            DropdownMenuItem(value: 'URBAN', child: Text('Urban')),
          ],
          onChanged: (value) {
            if (value == null) return;
            setState(() => _selectedRegion = value);
          },
          decoration: const InputDecoration(
            labelText: 'Region *',
            border: OutlineInputBorder(),
          ),
        ),
        const SizedBox(height: 12),
        DropdownButtonFormField<String>(
          key: ValueKey('plan_$_selectedPlanId'),
          initialValue: _selectedPlanId,
          items: _plans.map((plan) {
            final name = (plan['name'] ?? 'Plan').toString();
            final price = plan['yearlyPrice'];
            final yearly = price is num
                ? price.toDouble().toStringAsFixed(2)
                : (double.tryParse(price?.toString() ?? '0') ?? 0)
                    .toStringAsFixed(2);
            return DropdownMenuItem<String>(
              value: (plan['id'] ?? '').toString(),
              child: Text('$name (₹$yearly / year)'),
            );
          }).toList(),
          onChanged: (value) {
            if (value == null || value.isEmpty) return;
            setState(() {
              _selectedPlanId = value;
              _quotation = null;
              _paymentRequest = null;
            });
          },
          decoration: const InputDecoration(
            labelText: 'Select Plan *',
            border: OutlineInputBorder(),
          ),
        ),
        if (selectedPlanName.isNotEmpty) ...[
          const SizedBox(height: 12),
          PremiumCard(
            padding: const EdgeInsets.all(12),
            child: Row(
              children: [
                Container(
                  width: 34,
                  height: 34,
                  decoration: BoxDecoration(
                    color: const Color(0x144F46E5),
                    borderRadius: BorderRadius.circular(10),
                  ),
                  child: const Icon(
                    Icons.workspace_premium_outlined,
                    color: AppTheme.brandIndigo,
                    size: 18,
                  ),
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        selectedPlanName,
                        style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                              fontWeight: FontWeight.w700,
                            ),
                      ),
                      Text(
                        'Annual price: ₹$selectedPlanYearly',
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                  ),
                ),
                if (_isTrialPlan)
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 8,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: const Color(0x14059669),
                      borderRadius: BorderRadius.circular(8),
                    ),
                    child: Text(
                      'TRIAL',
                      style: Theme.of(context).textTheme.bodySmall?.copyWith(
                            color: AppTheme.brandEmerald,
                            fontWeight: FontWeight.w700,
                          ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ],
    );
  }

  Widget _buildQuotationStep() {
    if (_quotation == null) {
      return _buildStepContext(
        icon: Icons.request_quote_outlined,
        title: 'Quotation Pending',
        description:
            'Use "Generate Quotation" to calculate subtotal, GST and total based on selected plan and location.',
      );
    }

    final pricing = _quotation?['pricing'] as Map<String, dynamic>? ?? {};
    final plan = pricing['plan'] as Map<String, dynamic>? ?? {};
    final subtotal = _toMoney(pricing['subtotal']);
    final gst = _toMoney(pricing['gst']);
    final total = _toMoney(pricing['total']);

    return PremiumCard(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          _buildStepContext(
            icon: Icons.receipt_long_outlined,
            title: 'Quotation Ready',
            description:
                'Review quote totals before moving to payment and activation.',
          ),
          const SizedBox(height: 10),
          Text(
            'Quotation #${(_quotation?['quotationNumber'] ?? '').toString()}',
            style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
          ),
          const SizedBox(height: 6),
          Text('Plan: ${(plan['name'] ?? '').toString()}'),
          const SizedBox(height: 6),
          _buildPriceRow(label: 'Subtotal', value: '₹$subtotal'),
          _buildPriceRow(label: 'GST', value: '₹$gst'),
          const SizedBox(height: 4),
          _buildPriceRow(
            label: 'Total',
            value: '₹$total',
            emphasized: true,
          ),
          const SizedBox(height: 10),
          OutlinedButton(
            onPressed: _busy ? null : _generateQuotation,
            child: const Text('Regenerate Quotation'),
          ),
        ],
      ),
    );
  }

  Widget _buildPaymentStep() {
    if (_isTrialPlan) {
      return _buildStepContext(
        icon: Icons.check_circle_outline,
        title: 'No Payment Required',
        description: 'Trial onboarding skips payment and moves to activation.',
      );
    }

    if (_paymentRequest == null) {
      return _buildStepContext(
        icon: Icons.payments_outlined,
        title: 'Payment Request Pending',
        description:
            'Press "Create Payment" to generate the onboarding amount for this tenant.',
      );
    }

    final total = _toMoney(_paymentRequest?['totalAmount']);
    final isPaid = _isPaymentCompleted;
    return PremiumCard(
      padding: const EdgeInsets.all(12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Payment #${(_paymentRequest?['id'] ?? '').toString()}',
            style: Theme.of(context).textTheme.bodyLarge?.copyWith(
                  fontWeight: FontWeight.w700,
                ),
          ),
          const SizedBox(height: 6),
          _buildPriceRow(label: 'Amount', value: '₹$total', emphasized: true),
          const SizedBox(height: 6),
          Row(
            children: [
              Text(
                'Status:',
                style: Theme.of(context).textTheme.bodyMedium,
              ),
              const SizedBox(width: 8),
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 3),
                decoration: BoxDecoration(
                  color: isPaid
                      ? const Color(0x14059669)
                      : const Color(0x14D97706),
                  borderRadius: BorderRadius.circular(8),
                ),
                child: Text(
                  _paymentStatus,
                  style: Theme.of(context).textTheme.bodySmall?.copyWith(
                        color: isPaid
                            ? AppTheme.brandEmerald
                            : const Color(0xFFD97706),
                        fontWeight: FontWeight.w700,
                      ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (!isPaid)
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                ElevatedButton.icon(
                  onPressed: _busy ? null : () => _markPaymentPaid('CASH'),
                  icon: const Icon(Icons.payments_outlined, size: 16),
                  label: const Text('Mark Paid (Cash)'),
                ),
                ElevatedButton.icon(
                  onPressed: _busy ? null : () => _markPaymentPaid('UPI_QR'),
                  icon: const Icon(Icons.qr_code_2, size: 16),
                  label: const Text('Mark Paid (UPI QR)'),
                ),
              ],
            ),
        ],
      ),
    );
  }

  Widget _buildActivationStep() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        _buildStepContext(
          icon: Icons.bolt_outlined,
          title: 'Activate Tenant Account',
          description:
              'Set a strong admin password. The tenant can use this to sign in immediately after activation.',
        ),
        const SizedBox(height: 12),
        TextFormField(
          controller: _passwordController,
          obscureText: true,
          decoration: const InputDecoration(
            labelText: 'Tenant Admin Password *',
            border: OutlineInputBorder(),
            helperText: 'Minimum 6 characters',
          ),
        ),
        const SizedBox(height: 10),
        PremiumCard(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
          child: Row(
            children: [
              Icon(
                _isTrialPlan ? Icons.timer_outlined : Icons.verified_outlined,
                color: _isTrialPlan
                    ? const Color(0xFFD97706)
                    : AppTheme.brandEmerald,
                size: 18,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  _isTrialPlan
                      ? 'Activation mode: Trial'
                      : 'Activation mode: Paid Subscription',
                  style: Theme.of(context).textTheme.bodyMedium?.copyWith(
                        fontWeight: FontWeight.w600,
                      ),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _buildStepContext({
    required IconData icon,
    required String title,
    required String description,
  }) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0x224F46E5)),
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [
            Color(0x124F46E5),
            Color(0x08F59E0B),
          ],
        ),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 34,
            height: 34,
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.85),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: AppTheme.brandIndigo, size: 18),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    fontWeight: FontWeight.w700,
                    color: AppTheme.textPrimary,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  description,
                  style: const TextStyle(
                    fontSize: 12,
                    color: AppTheme.textSecondary,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildPriceRow({
    required String label,
    required String value,
    bool emphasized = false,
  }) {
    final textStyle = TextStyle(
      fontWeight: emphasized ? FontWeight.w700 : FontWeight.w600,
      color: emphasized ? AppTheme.textPrimary : AppTheme.textSecondary,
    );

    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 2),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: textStyle,
            ),
          ),
          Text(
            value,
            style: textStyle.copyWith(
              color: AppTheme.textPrimary,
            ),
          ),
        ],
      ),
    );
  }

  String _toMoney(dynamic value) {
    if (value is num) return value.toStringAsFixed(2);
    return (double.tryParse(value?.toString() ?? '0') ?? 0).toStringAsFixed(2);
  }
}
