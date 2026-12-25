import '../../../../core/result/result.dart';
import '../entities/user_session.dart';
import '../value_objects/auth_value_objects.dart';

abstract interface class AuthRepository {
  Future<Result<UserSession, AppFailure>> signIn({
    required EmailAddress email,
    required PasswordValue password,
  });

  Future<Result<UserSession, AppFailure>> signUp({
    required String displayName,
    required EmailAddress email,
    required PasswordValue password,
  });

  Future<void> signOut();
}
