import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import '../services/api_service.dart';

class AuthProvider extends ChangeNotifier {
  final ApiService _api = ApiService();

  bool _isLoading = false;
  String? _error;
  String? _token;
  Map<String, dynamic>? _user;
  Map<String, dynamic>? _restoredEnvironment;

  bool get isLoading => _isLoading;
  String? get error => _error;
  bool get isAuthenticated => _token != null && _user != null;
  Map<String, dynamic>? get user => _user;
  String? get sessionId => _user?['sessionId'] as String?;
  Map<String, dynamic>? get restoredEnvironment => _restoredEnvironment;

  Future<bool> tryAutoLogin() async {
    final prefs = await SharedPreferences.getInstance();
    final savedToken = prefs.getString('smartadmit_token');
    if (savedToken == null || savedToken.isEmpty) return false;

    _token = savedToken;
    _api.setAuthToken(savedToken);

    final res = await _api.restoreStudentSession();
    if (res['success'] == true) {
      _user = res['user'] as Map<String, dynamic>;
      _restoredEnvironment = res['environment'] as Map<String, dynamic>?;
      await prefs.setString('session_id', _user!['sessionId'] as String);
      notifyListeners();
      return true;
    } else {
      await logout();
      return false;
    }
  }

  Future<bool> register({
    required String fullName,
    required String email,
    required String password,
    String phone = '',
  }) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    final prefs = await SharedPreferences.getInstance();
    final existingSession = prefs.getString('session_id');

    final res = await _api.registerStudent(
      fullName: fullName,
      email: email,
      password: password,
      phone: phone,
      existingSessionId: existingSession,
    );

    _isLoading = false;
    if (res['success'] == true) {
      _token = res['token'] as String;
      _user = res['user'] as Map<String, dynamic>;
      _api.setAuthToken(_token);
      await prefs.setString('smartadmit_token', _token!);
      await prefs.setString('session_id', _user!['sessionId'] as String);
      notifyListeners();
      return true;
    } else {
      _error = (res['message'] as String?) ?? 'Registration failed.';
      notifyListeners();
      return false;
    }
  }

  Future<bool> login({
    required String email,
    required String password,
  }) async {
    _isLoading = true;
    _error = null;
    notifyListeners();

    final res = await _api.loginStudent(email: email, password: password);

    _isLoading = false;
    if (res['success'] == true) {
      _token = res['token'] as String;
      _user = res['user'] as Map<String, dynamic>;
      _restoredEnvironment = res['environment'] as Map<String, dynamic>?;
      _api.setAuthToken(_token);

      final prefs = await SharedPreferences.getInstance();
      await prefs.setString('smartadmit_token', _token!);
      await prefs.setString('session_id', _user!['sessionId'] as String);
      notifyListeners();
      return true;
    } else {
      _error = (res['message'] as String?) ?? 'Login failed.';
      notifyListeners();
      return false;
    }
  }

  Future<void> logout() async {
    _token = null;
    _user = null;
    _restoredEnvironment = null;
    _api.setAuthToken(null);
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove('smartadmit_token');
    await prefs.remove('session_id');
    notifyListeners();
  }
}