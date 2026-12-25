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

  AuthMode get mode => _mode;
  AsyncFlowStatus get status => _status;
  UserSession? get session => _session;
  String? get errorMessageKey => _errorMessageKey;
  bool get isAuthenticated => _session != null;

  void setMode(AuthMode nextMode) {
    if (_mode == nextMode) return;
    _mode = nextMode;
    _errorMessageKey = null;
    notifyListeners();
  }

  void toggleMode() {
    setMode(_mode == AuthMode.signIn ? AuthMode.signUp : AuthMode.signIn);
  }

  Future<void> submit({
    required String emailRaw,
    required String passwordRaw,
    String displayNameRaw = '',
  }) async {
    _status = AsyncFlowStatus.loading;
    _errorMessageKey = null;
    notifyListeners();

    final emailResult = EmailAddress.create(emailRaw);
    final passwordResult = PasswordValue.create(passwordRaw);

    if (emailResult case FailureResult(failure: final f)) {
      _status = AsyncFlowStatus.error;
      _errorMessageKey = f.messageKey;
      notifyListeners();
      return;
    }
    if (passwordResult case FailureResult(failure: final f)) {
      _status = AsyncFlowStatus.error;
      _errorMessageKey = f.messageKey;
      notifyListeners();
      return;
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

    result.fold(
      onSuccess: (userSession) {
        _session = userSession;
        _status = AsyncFlowStatus.success;
      },
      onFailure: (failure) {
        _status = AsyncFlowStatus.error;
        _errorMessageKey = failure.messageKey;
      },
    );
    notifyListeners();
  }

  Future<void> signOut() async {
    await _repository.signOut();
    _session = null;
    _status = AsyncFlowStatus.idle;
    _errorMessageKey = null;
    notifyListeners();
  }
}
