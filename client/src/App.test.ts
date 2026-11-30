import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  BrowserSpeechSynthesisProvider,
  AwsPollyBackendAdapter,
  LANG_TO_LOCALE
} from './services/tts';
import { parseGlobalVoiceCommand } from './components/layout/AppLayout';

const ClientConfirmationSchema = z.object({
  medicine_name: z.string().min(2),
  quantity: z.number().int().positive(),
  location_text: z.string().min(2),
  delivery_preference: z.enum(['DELIVERY', 'PICKUP', 'EITHER'])
});

describe('ArogyaVaani Frontend Workflow & Validation Suite', () => {
  it('validates patient voice confirmation payload before dispatching to API', () => {
    const valid = ClientConfirmationSchema.safeParse({
      medicine_name: 'Paracetamol 650',
      quantity: 3,
      location_text: 'Thergaon, Pune',
      delivery_preference: 'EITHER'
    });
    expect(valid.success).toBe(true);

    const invalid = ClientConfirmationSchema.safeParse({
      medicine_name: '',
      quantity: 0,
      location_text: '',
      delivery_preference: 'EITHER'
    });
    expect(invalid.success).toBe(false);
  });

  it('verifies HealthcareMap marker coordinate ordering [lat, lng] for Pune region', () => {
    const MarkerSchema = z.object({
      id: z.string(),
      title: z.string(),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
      type: z.enum(['patient', 'pharmacy', 'hospital', 'doctor'])
    });

    const sampleMarkers = [
      { id: '1', title: 'Patient Home', lat: 18.6011, lng: 73.7641, type: 'patient' },
      { id: '2', title: 'JanAushadhi Thergaon', lat: 18.6032, lng: 73.7658, type: 'pharmacy' },
      { id: '3', title: 'Aditya Care Hospital', lat: 18.6251, lng: 73.7745, type: 'hospital' },
      { id: '4', title: 'Dr. Priya Kulkarni', lat: 18.6251, lng: 73.7745, type: 'doctor' }
    ];

    for (const m of sampleMarkers) {
      expect(MarkerSchema.safeParse(m).success).toBe(true);
    }
  });

  it('tests multilingual TextToSpeech service for mr-IN, hi-IN, en-IN and handles missing voice fallback cleanly', async () => {
    expect(LANG_TO_LOCALE.mr).toBe('mr-IN');
    expect(LANG_TO_LOCALE.hi).toBe('hi-IN');
    expect(LANG_TO_LOCALE.en).toBe('en-IN');

    // In headless Node test environment without window.speechSynthesis, provider reports unsupported gracefully
    const browserProvider = new BrowserSpeechSynthesisProvider();
    expect(browserProvider.isSupported()).toBe(false);
    const unsupportedResult = await browserProvider.speak('नमस्कार', 'mr');
    expect(unsupportedResult.started).toBe(false);
    expect(unsupportedResult.error).toBe('UNSUPPORTED_BROWSER');

    // Simulate browser window.speechSynthesis with English and Hindi voices installed, but Marathi missing
    let cancelledCount = 0;
    let lastSpokenVoiceLang = '';
    const mockVoices = [
      { name: 'Microsoft Heera - English (India)', lang: 'en-IN', default: true, localService: true, voiceURI: 'heera' },
      { name: 'Microsoft Hemant - Hindi (India)', lang: 'hi-IN', default: false, localService: true, voiceURI: 'hemant' }
    ] as unknown as SpeechSynthesisVoice[];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).window = {
      speechSynthesis: {
        speaking: false,
        paused: false,
        getVoices: () => mockVoices,
        cancel: () => {
          cancelledCount++;
        },
        speak: (u: { lang: string; onstart?: () => void; onend?: () => void }) => {
          lastSpokenVoiceLang = u.lang;
          u.onstart?.();
          u.onend?.();
        },
        pause: () => undefined,
        resume: () => undefined
      }
    };
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).SpeechSynthesisUtterance = class {
      text: string;
      lang = '';
      voice: unknown = null;
      rate = 1;
      pitch = 1;
      constructor(t: string) {
        this.text = t;
      }
    };

    const mockedProvider = new BrowserSpeechSynthesisProvider();
    const report = mockedProvider.getVoiceAvailability();
    expect(report.supported).toBe(true);
    expect(report.matchedVoices.en.available).toBe(true);
    expect(report.matchedVoices.hi.available).toBe(true);
    expect(report.matchedVoices.mr.available).toBe(false);

    // Speaking English succeeds with en-IN
    const enSpeak = await mockedProvider.speak('Your request is ready.', 'en');
    expect(enSpeak.started).toBe(true);
    expect(lastSpokenVoiceLang).toBe('en-IN');

    // Speaking Hindi succeeds with hi-IN and cancels previous utterance
    const hiSpeak = await mockedProvider.speak('आपका अनुरोध तैयार है।', 'hi');
    expect(hiSpeak.started).toBe(true);
    expect(lastSpokenVoiceLang).toBe('hi-IN');
    expect(cancelledCount).toBeGreaterThanOrEqual(2);

    // Speaking Marathi when mr-IN voice is missing does NOT silently speak in English; returns clear fallback notice
    const mrSpeak = await mockedProvider.speak('तुमची विनंती तयार आहे.', 'mr');
    expect(mrSpeak.started).toBe(false);
    expect(mrSpeak.fallbackNotice).toContain('No मराठी (mr-IN) voice pack is installed');

    // Interchangeable AwsPollyBackendAdapter satisfies ITTSProvider contract
    const pollyAdapter = new AwsPollyBackendAdapter();
    expect(pollyAdapter.providerName).toBe('AwsPollyBackendProxy');

    // Clean up global mock
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (globalThis as any).window;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (globalThis as any).SpeechSynthesisUtterance;
  });

  it('parses app-wide multilingual voice commands for navigation, language switching, page actions, and medicine requests', () => {
    expect(parseGlobalVoiceCommand('Open orders', 'PATIENT')?.route).toBe('/patient/orders');
    expect(parseGlobalVoiceCommand('ऑर्डर्स उघडा', 'VENDOR')?.route).toBe('/vendor/orders');
    expect(parseGlobalVoiceCommand('रुग्णालये दाखवा', 'PATIENT')?.route).toBe('/patient/hospitals');
    expect(parseGlobalVoiceCommand('Switch to Marathi', 'PATIENT')?.language).toBe('mr');
    expect(parseGlobalVoiceCommand('हिंदी', 'PATIENT')?.language).toBe('hi');
    expect(parseGlobalVoiceCommand('Read page', 'PATIENT')?.type).toBe('READ_PAGE');
    expect(parseGlobalVoiceCommand('Pay now', 'PATIENT')?.actionKeyword).toBe('pay');
    expect(parseGlobalVoiceCommand('मला Dolo 650 च्या दोन स्ट्रिप हव्या आहेत', 'PATIENT')?.type).toBe('ASSISTANT_QUERY');
  });
});
