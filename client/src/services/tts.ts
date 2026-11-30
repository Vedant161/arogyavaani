export type SupportedLanguage = 'en' | 'hi' | 'mr';
export type BCP47Locale = 'en-IN' | 'hi-IN' | 'mr-IN';

export const LANG_TO_LOCALE: Record<SupportedLanguage, BCP47Locale> = {
  mr: 'mr-IN',
  hi: 'hi-IN',
  en: 'en-IN'
};

export const LANGUAGE_LABELS: Record<SupportedLanguage, string> = {
  mr: 'मराठी (mr-IN)',
  hi: 'हिन्दी (hi-IN)',
  en: 'English (en-IN)'
};

export type TTSPlaybackState = 'IDLE' | 'SPEAKING' | 'PAUSED' | 'UNSUPPORTED' | 'ERROR';

export interface VoiceAvailabilityReport {
  supported: boolean;
  totalVoices: number;
  matchedVoices: Record<SupportedLanguage, { available: boolean; voiceName: string | null; lang: string | null }>;
}

export interface SpeakResult {
  started: boolean;
  locale: BCP47Locale;
  matchedVoiceName: string | null;
  fallbackNotice: string | null;
  error: string | null;
}

export interface ITTSProvider {
  readonly providerName: string;
  isSupported(): boolean;
  getVoiceAvailability(): VoiceAvailabilityReport;
  speak(text: string, lang: SupportedLanguage, onStateChange?: (state: TTSPlaybackState) => void): Promise<SpeakResult>;
  pause(): void;
  resume(): void;
  stop(): void;
}

/**
 * Primary Browser SpeechSynthesis Provider
 * - Loads voices via speechSynthesis.getVoices() and listens to onvoiceschanged
 * - Selects best matching voice for mr-IN, hi-IN, en-IN
 * - Prevents silent wrong-language speech when a requested language voice is missing
 * - Cancels previous utterances to prevent overlapping speech
 */
export class BrowserSpeechSynthesisProvider implements ITTSProvider {
  readonly providerName = 'BrowserSpeechSynthesis';
  private voices: SpeechSynthesisVoice[] = [];
  private listeners = new Set<() => void>();

  constructor() {
    if (this.isSupported()) {
      this.refreshVoices();
      if (typeof window.speechSynthesis.addEventListener === 'function') {
        window.speechSynthesis.addEventListener('voiceschanged', () => this.refreshVoices());
      } else {
        window.speechSynthesis.onvoiceschanged = () => this.refreshVoices();
      }
    }
  }

  isSupported(): boolean {
    return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
  }

  private refreshVoices() {
    if (!this.isSupported()) return;
    try {
      this.voices = window.speechSynthesis.getVoices() || [];
      this.listeners.forEach((cb) => cb());
    } catch {
      this.voices = [];
    }
  }

  onVoicesUpdated(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  findBestVoice(lang: SupportedLanguage): SpeechSynthesisVoice | null {
    if (!this.isSupported()) return null;
    if (this.voices.length === 0) {
      this.voices = window.speechSynthesis.getVoices() || [];
    }

    const targetBcp = LANG_TO_LOCALE[lang].toLowerCase(); // e.g., mr-in, hi-in, en-in
    const prefix = lang.toLowerCase(); // mr, hi, en

    // 1. Exact locale match (e.g., mr-IN, hi-IN, en-IN)
    const exact = this.voices.find((v) => v.lang.toLowerCase().replace('_', '-') === targetBcp);
    if (exact) return exact;

    // 2. Prefix match (e.g., mr, hi, en-GB/en-US for English)
    const prefixMatch = this.voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
    if (prefixMatch) return prefixMatch;

    // 3. Name match for Marathi / Hindi voices on Windows/Android
    const keyword = lang === 'mr' ? 'marathi' : lang === 'hi' ? 'hindi' : 'english';
    const nameMatch = this.voices.find((v) => v.name.toLowerCase().includes(keyword));
    return nameMatch || null;
  }

  getVoiceAvailability(): VoiceAvailabilityReport {
    if (!this.isSupported()) {
      return {
        supported: false,
        totalVoices: 0,
        matchedVoices: {
          mr: { available: false, voiceName: null, lang: null },
          hi: { available: false, voiceName: null, lang: null },
          en: { available: false, voiceName: null, lang: null }
        }
      };
    }

    const mrVoice = this.findBestVoice('mr');
    const hiVoice = this.findBestVoice('hi');
    const enVoice = this.findBestVoice('en');

    return {
      supported: true,
      totalVoices: this.voices.length,
      matchedVoices: {
        mr: { available: Boolean(mrVoice), voiceName: mrVoice?.name || null, lang: mrVoice?.lang || null },
        hi: { available: Boolean(hiVoice), voiceName: hiVoice?.name || null, lang: hiVoice?.lang || null },
        en: { available: Boolean(enVoice), voiceName: enVoice?.name || null, lang: enVoice?.lang || null }
      }
    };
  }

  async speak(
    text: string,
    lang: SupportedLanguage,
    onStateChange?: (state: TTSPlaybackState) => void
  ): Promise<SpeakResult> {
    const locale = LANG_TO_LOCALE[lang];
    const cleanText = text.trim();
    if (!cleanText) {
      return { started: false, locale, matchedVoiceName: null, fallbackNotice: null, error: 'Empty text' };
    }

    if (!this.isSupported()) {
      onStateChange?.('UNSUPPORTED');
      return {
        started: false,
        locale,
        matchedVoiceName: null,
        fallbackNotice: 'Speech synthesis is not supported by this browser. Displaying text response only.',
        error: 'UNSUPPORTED_BROWSER'
      };
    }

    // Prevent overlapping speech by cancelling any active or queued utterance
    window.speechSynthesis.cancel();

    const matchedVoice = this.findBestVoice(lang);
    if (!matchedVoice) {
      // Requirement 11: If the requested voice is unavailable, show a clear fallback message instead of silently speaking in the wrong language
      onStateChange?.('IDLE');
      return {
        started: false,
        locale,
        matchedVoiceName: null,
        fallbackNotice: `No ${LANGUAGE_LABELS[lang]} voice pack is installed on this browser/OS. Spoken audio skipped to avoid speaking in the wrong language. Install the ${LANGUAGE_LABELS[lang]} system TTS voice or switch language.`,
        error: null
      };
    }

    return new Promise<SpeakResult>((resolve) => {
      try {
        const utterance = new SpeechSynthesisUtterance(cleanText);
        utterance.voice = matchedVoice;
        utterance.lang = matchedVoice.lang || locale;
        utterance.rate = 1.0;
        utterance.pitch = 1.0;

        utterance.onstart = () => {
          onStateChange?.('SPEAKING');
        };
        utterance.onpause = () => {
          onStateChange?.('PAUSED');
        };
        utterance.onresume = () => {
          onStateChange?.('SPEAKING');
        };
        utterance.onend = () => {
          onStateChange?.('IDLE');
        };
        utterance.onerror = () => {
          onStateChange?.('ERROR');
        };

        window.speechSynthesis.speak(utterance);
        onStateChange?.('SPEAKING');

        resolve({
          started: true,
          locale,
          matchedVoiceName: `${matchedVoice.name} (${matchedVoice.lang})`,
          fallbackNotice: null,
          error: null
        });
      } catch (err) {
        onStateChange?.('ERROR');
        resolve({
          started: false,
          locale,
          matchedVoiceName: null,
          fallbackNotice: 'Speech synthesis encountered an audio playback error.',
          error: err instanceof Error ? err.message : 'TTS_ERROR'
        });
      }
    });
  }

  pause(): void {
    if (this.isSupported() && window.speechSynthesis.speaking && !window.speechSynthesis.paused) {
      window.speechSynthesis.pause();
    }
  }

  resume(): void {
    if (this.isSupported() && window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
    }
  }

  stop(): void {
    if (this.isSupported()) {
      window.speechSynthesis.cancel();
    }
  }
}

/**
 * Interchangeable AWS Polly Backend Proxy Adapter Stub
 * Allows future server-side AWS Polly integration via /api/voice/tts without exposing AWS credentials in frontend code.
 */
export class AwsPollyBackendAdapter implements ITTSProvider {
  readonly providerName = 'AwsPollyBackendProxy';
  private fallbackBrowser = new BrowserSpeechSynthesisProvider();

  isSupported(): boolean {
    return this.fallbackBrowser.isSupported();
  }

  getVoiceAvailability(): VoiceAvailabilityReport {
    return this.fallbackBrowser.getVoiceAvailability();
  }

  async speak(
    text: string,
    lang: SupportedLanguage,
    onStateChange?: (state: TTSPlaybackState) => void
  ): Promise<SpeakResult> {
    // Delegates to BrowserSpeechSynthesis until backend AWS Polly stream endpoint is enabled
    return this.fallbackBrowser.speak(text, lang, onStateChange);
  }

  pause(): void {
    this.fallbackBrowser.pause();
  }

  resume(): void {
    this.fallbackBrowser.resume();
  }

  stop(): void {
    this.fallbackBrowser.stop();
  }
}

class TextToSpeechService {
  private provider: ITTSProvider = new BrowserSpeechSynthesisProvider();
  private autoSpeakEnabled: boolean = true;

  constructor() {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('arogyavaani_tts_autospeak');
      if (saved !== null) {
        this.autoSpeakEnabled = saved === 'true';
      }
    }
  }

  setProvider(provider: ITTSProvider) {
    this.provider.stop();
    this.provider = provider;
  }

  getProvider(): ITTSProvider {
    return this.provider;
  }

  isAutoSpeakEnabled(): boolean {
    return this.autoSpeakEnabled;
  }

  setAutoSpeakEnabled(enabled: boolean) {
    this.autoSpeakEnabled = enabled;
    if (typeof window !== 'undefined') {
      localStorage.setItem('arogyavaani_tts_autospeak', String(enabled));
    }
    if (!enabled) {
      this.stop();
    }
  }

  onVoicesUpdated(cb: () => void): () => void {
    if (this.provider instanceof BrowserSpeechSynthesisProvider) {
      return this.provider.onVoicesUpdated(cb);
    }
    return () => undefined;
  }

  getVoiceAvailability(): VoiceAvailabilityReport {
    return this.provider.getVoiceAvailability();
  }

  speak(
    text: string,
    lang: SupportedLanguage,
    onStateChange?: (state: TTSPlaybackState) => void
  ): Promise<SpeakResult> {
    return this.provider.speak(text, lang, onStateChange);
  }

  pause() {
    this.provider.pause();
  }

  resume() {
    this.provider.resume();
  }

  stop() {
    this.provider.stop();
  }
}

export const ttsService = new TextToSpeechService();
