import 'dart:typed_data';

/// Abstract local-only audio replay store (Rule #4: 0 bytes ever uploaded).
abstract interface class LocalAudioReplayStore {
  Future<void> saveWav(String mode, String sessionId, Uint8List wavBytes);
  Future<Uint8List?> getWav(String mode, String sessionId);
  Future<void> deleteWav(String mode, String sessionId);
  Future<void> clearMode(String mode);
}

final class InMemoryLocalAudioReplayStore implements LocalAudioReplayStore {
  final Map<String, Uint8List> _store = <String, Uint8List>{};

  String _key(String mode, String sessionId) => '$mode::$sessionId';

  @override
  Future<void> saveWav(String mode, String sessionId, Uint8List wavBytes) async {
    _store[_key(mode, sessionId)] = Uint8List.fromList(wavBytes);
  }

  @override
  Future<Uint8List?> getWav(String mode, String sessionId) async =>
      _store[_key(mode, sessionId)];

  @override
  Future<void> deleteWav(String mode, String sessionId) async {
    _store.remove(_key(mode, sessionId));
  }

  @override
  Future<void> clearMode(String mode) async {
    _store.removeWhere((k, _) => k.startsWith('$mode::'));
  }
}
