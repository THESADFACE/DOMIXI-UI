import 'dart:typed_data';

/// In-memory PCM buffer enforcing Strict Edge-First Privacy (Rule #4).
/// Raw audio NEVER leaves this buffer; [wipe] zeroes every sample in RAM inside `finally`.
final class RawPcmBuffer {
  RawPcmBuffer({
    required Float64List samples,
    required this.sampleRateHz,
  }) : _samples = Float64List.fromList(samples);

  final Float64List _samples;
  final int sampleRateHz;
  bool _wiped = false;

  bool get isWiped => _wiped;
  int get length => _samples.length;

  int get durationMs => ((_samples.length / sampleRateHz) * 1000).round();

  Float64List readSamples() {
    if (_wiped) {
      throw StateError('Cannot read RawPcmBuffer after wipe()');
    }
    return _samples;
  }

  /// Zeroes every sample in memory immediately after edge extraction.
  void wipe() {
    if (_wiped) return;
    _samples.fillRange(0, _samples.length, 0.0);
    _wiped = true;
  }
}
