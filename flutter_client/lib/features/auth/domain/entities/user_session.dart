import '../value_objects/auth_value_objects.dart';

/// Immutable authenticated session entity.
/// Carries [pseudonymousSubjectId] so raw email/PII never enters AI payloads (Rule #4).
final class UserSession {
  const UserSession({
    required this.uid,
    required this.displayName,
    required this.email,
    required this.pseudonymousSubjectId,
    required this.bearerToken,
  });

  final String uid;
  final String displayName;
  final EmailAddress email;
  final PseudonymousSubjectId pseudonymousSubjectId;
  final String bearerToken;
}
