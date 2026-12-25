import 'dart:convert';
import 'package:crypto/crypto.dart';
import '../../../../core/result/result.dart';
import '../../domain/entities/user_session.dart';
import '../../domain/repositories/auth_repository.dart';
import '../../domain/value_objects/auth_value_objects.dart';

/// Adapter implementation ready to delegate to FirebaseAuthDataSource in production
/// while operating cleanly in local/offline sandbox during v0.2.0.
final class LocalFirebaseReadyAuthRepository implements AuthRepository {
  UserSession? _current;

  UserSession? get currentSession => _current;

  @override
  Future<Result<UserSession, AppFailure>> signIn({
    required EmailAddress email,
    required PasswordValue password,
  }) async {
    final session = _buildSession(
      email: email,
      displayName: email.value.split('@').first,
    );
    _current = session;
    return Success(session);
  }

  @override
  Future<Result<UserSession, AppFailure>> signUp({
    required String displayName,
    required EmailAddress email,
    required PasswordValue password,
  }) async {
    final cleanName = displayName.trim();
    if (cleanName.isEmpty) {
      return const FailureResult(
        ValidationFailure(
          code: 'EMPTY_DISPLAY_NAME',
          messageKey: 'auth.errorEmptyName',
        ),
      );
    }
    final session = _buildSession(email: email, displayName: cleanName);
    _current = session;
    return Success(session);
  }

  @override
  Future<void> signOut() async {
    _current = null;
  }

  UserSession _buildSession({
    required EmailAddress email,
    required String displayName,
  }) {
    final digest = sha256.convert(utf8.encode('domixi-subject:${email.value}')).toString();
    final subjectRaw = 'dmx_${digest.substring(0, 24)}';
    final subjectId = PseudonymousSubjectId.create(subjectRaw).fold(
      onSuccess: (v) => v,
      onFailure: (_) => throw StateError('Invalid derived subject ID'),
    );
    return UserSession(
      uid: 'uid_${digest.substring(0, 16)}',
      displayName: displayName,
      email: email,
      pseudonymousSubjectId: subjectId,
      bearerToken: 'dev-token:$subjectRaw',
    );
  }
}
