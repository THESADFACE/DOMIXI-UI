import 'package:flutter/foundation.dart';
import '../../../../core/result/result.dart';
import '../../domain/entities/user_session.dart';
import '../../domain/repositories/auth_repository.dart';
import '../../domain/value_objects/auth_value_objects.dart';

enum AuthMode { signIn, signUp }

final class AuthController extends ChangeNotifier {
  AuthController({required AuthRepository repository})
      : _repository = repository;

  final AuthRepository _repository;

  AuthMode _mode = AuthMode.signIn;
  AsyncFlowStatus _status = AsyncFlowStatus.idle;
  UserSession? _session;
  String? _errorMessageKey;
  String? _invalidField;

  AuthMode get mode => _mode;
  AsyncFlowStatus get status => _status;
  UserSession? get session => _session;
  String? get errorMessageKey => _errorMessageKey;
  String? get invalidField => _invalidField;
  bool get isAuthenticated => _session != null;

  void setMode(AuthMode nextMode) {
    if (_mode == nextMode) return;
    _mode = nextMode;
    _errorMessageKey = null;
    _invalidField = null;
    notifyListeners();
  }

  void toggleMode() {
    setMode(_mode == AuthMode.signIn ? AuthMode.signUp : AuthMode.signIn);
  }

  void clearErrorForField(String field) {
    if (_invalidField != field) return;
    _invalidField = null;
    _errorMessageKey = null;
    if (_status == AsyncFlowStatus.error) {
      _status = AsyncFlowStatus.idle;
    }
    notifyListeners();
  }

  Future<bool> submit({
    required String emailRaw,
    required String passwordRaw,
    String displayNameRaw = '',
  }) async {
    _status = AsyncFlowStatus.loading;
    _errorMessageKey = null;
    _invalidField = null;
    notifyListeners();

    if (_mode == AuthMode.signUp && displayNameRaw.trim().isEmpty) {
      _status = AsyncFlowStatus.error;
      _errorMessageKey = 'auth.errorEmptyName';
      _invalidField = 'displayName';
      notifyListeners();
      return false;
    }

    final emailResult = EmailAddress.create(emailRaw);
    final passwordResult = PasswordValue.create(passwordRaw);

    if (emailResult case FailureResult(failure: final f)) {
      _status = AsyncFlowStatus.error;
      _errorMessageKey = f.messageKey;
      _invalidField = 'email';
      notifyListeners();
      return false;
    }
    if (passwordResult case FailureResult(failure: final f)) {
      _status = AsyncFlowStatus.error;
      _errorMessageKey = f.messageKey;
      _invalidField = 'password';
      notifyListeners();
      return false;
    }

    final email = (emailResult as Success<EmailAddress, ValidationFailure>).value;
    final password =
        (passwordResult as Success<PasswordValue, ValidationFailure>).value;

    final result = _mode == AuthMode.signIn
        ? await _repository.signIn(email: email, password: password)
        : await _repository.signUp(
            displayName: displayNameRaw,
            email: email,
            password: password,
          );

    var ok = false;
    result.fold(
      onSuccess: (userSession) {
        _session = userSession;
        _status = AsyncFlowStatus.success;
        ok = true;
      },
      onFailure: (failure) {
        _status = AsyncFlowStatus.error;
        _errorMessageKey = failure.messageKey;
      },
    );
    notifyListeners();
    return ok;
  }

  Future<void> signOut() async {
    await _repository.signOut();
    _session = null;
    _status = AsyncFlowStatus.idle;
    _errorMessageKey = null;
    _invalidField = null;
    notifyListeners();
  }
}
