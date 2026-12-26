import '../../domain/interfaces/live_audio_platform_bridge.dart';
import 'platform_audio_bridge_stub.dart'
    if (dart.library.js_interop) 'platform_audio_bridge_web.dart' as impl;

LiveAudioPlatformBridge createPlatformAudioBridge() =>
    impl.createPlatformAudioBridgeImpl();
