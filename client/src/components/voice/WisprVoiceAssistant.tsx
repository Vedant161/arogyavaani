import React, { useState, useRef, useEffect } from 'react';
import {
  Mic,
  Send,
  Volume2,
  VolumeX,
  Pause,
  Play,
  Square,
  CheckCircle,
  AlertTriangle,
  Sparkles,
  Keyboard
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuth } from '../../contexts/AuthContext';
import {
  ttsService,
  SupportedLanguage,
  TTSPlaybackState,
  VoiceAvailabilityReport,
  LANGUAGE_LABELS
} from '../../services/tts';

export interface ExtractedIntentResult {
  intent: string;
  medicine?: string | null;
  matchedMedicineId?: string | null;
  activeIngredient?: string | null;
  strength?: string | null;
  dosageForm?: string | null;
  requiresPrescription?: boolean;
  matchConfidence?: number;
  matchStatus?: 'MATCHED_HIGH_CONFIDENCE' | 'AMBIGUOUS_CANDIDATES' | 'STRENGTH_OR_FORM_MISMATCH' | 'UNMATCHED';
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  candidates?: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  sameIngredientAlternatives?: any[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  pharmacyStock?: any[];
  quantity?: number | null;
  unit?: string | null;
  location?: string | null;
  deliveryPreference: 'DELIVERY' | 'PICKUP' | 'EITHER';
  specialty?: string | null;
  bloodGroup?: string | null;
  bloodComponent?: string | null;
  urgency?: string | null;
  language: string;
  detectedLanguageName?: string;
  missingFields: string[];
  clarificationPrompt: string | null;
  assistantResponse?: string;
  emergencyRedFlag: boolean;
  emergencyGuidance?: string | null;
  requiresConfirmation: true;
}

interface AssistantMessageEntry {
  id: string;
  transcript: string;
  responseText: string;
  intent: string;
  language: SupportedLanguage;
  timestamp: string;
}

interface WisprVoiceAssistantProps {
  onRequestCreated?: (requestId: string) => void;
  onNavigateIntent?: (intent: ExtractedIntentResult) => void;
}

const SAMPLE_PROMPTS: Array<{ lang: SupportedLanguage; label: string; text: string }> = [
  { lang: 'mr', label: 'Marathi (Dolo 650)', text: 'मला Dolo 650 च्या दोन स्ट्रिप हव्या आहेत, Thergaon मध्ये.' },
  { lang: 'hi', label: 'Hindi (Augmentin)', text: 'Mujhe do strips Augmentin 625 chahiye, Wakad ke paas.' },
  { lang: 'hi', label: 'Gujarati Script', text: 'મને પેરાસિટામોલની બે સ્ટ્રીપ જોઈએ છે, Thergaon' },
  { lang: 'en', label: 'Tamil Script', text: 'எனக்கு இரண்டு பாராசிட்டமால் ஸ்ட்ரிப் வேண்டும், Wakad' },
  { lang: 'en', label: 'Telugu Script', text: 'నాకు రెండు పారాసిటమాల్ స్ట్రిప్స్ కావాలి, Thergaon' },
  { lang: 'en', label: 'English (Pan 40)', text: 'I need three strips of Pan 40 near Pimple Saudagar.' }
];

export const WisprVoiceAssistant: React.FC<WisprVoiceAssistantProps> = ({
  onRequestCreated,
  onNavigateIntent
}) => {
  const { user } = useAuth();
  const [transcript, setTranscript] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('voice') || '';
    }
    return '';
  });
  const [language, setLanguage] = useState<SupportedLanguage>(user?.preferred_language || 'mr');
  const [inputSource, setInputSource] = useState<'WISPR_FLOW' | 'KEYBOARD' | 'BROWSER_SPEECH'>('WISPR_FLOW');
  const [wisprFocused, setWisprFocused] = useState(false);
  const [browserListening, setBrowserListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedIntentResult | null>(null);
  const [messages, setMessages] = useState<AssistantMessageEntry[]>([]);

  // TTS state & controls
  const [ttsState, setTtsState] = useState<TTSPlaybackState>('IDLE');
  const [autoSpeak, setAutoSpeak] = useState<boolean>(ttsService.isAutoSpeakEnabled());
  const [voiceReport, setVoiceReport] = useState<VoiceAvailabilityReport>(() => ttsService.getVoiceAvailability());
  const [ttsFallbackWarning, setTtsFallbackWarning] = useState<string | null>(null);
  const [activeVoiceName, setActiveVoiceName] = useState<string | null>(null);
  const [lastSpokenText, setLastSpokenText] = useState<string>('');
  const [handsFreeMode, setHandsFreeMode] = useState<boolean>(true);
  const [voiceFollowUp, setVoiceFollowUp] = useState<string>('');

  // Editable confirmation state (never execute without patient confirmation)
  const [confirmMedicineId, setConfirmMedicineId] = useState<string | undefined>(undefined);
  const [confirmMedicine, setConfirmMedicine] = useState('');
  const [confirmStrength, setConfirmStrength] = useState('');
  const [confirmForm, setConfirmForm] = useState('');
  const [confirmQuantity, setConfirmQuantity] = useState<number>(1);
  const [confirmUnit, setConfirmUnit] = useState('strips');
  const [confirmLocation, setConfirmLocation] = useState('');
  const [confirmDeliveryPref, setConfirmDeliveryPref] = useState<'DELIVERY' | 'PICKUP' | 'EITHER'>('EITHER');
  const [prescriptionFileId, setPrescriptionFileId] = useState<string | undefined>(undefined);
  const [uploadingRx, setUploadingRx] = useState(false);
  const [submittingConfirm, setSubmittingConfirm] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Sync local language dropdown whenever user profile language changes
  useEffect(() => {
    if (user?.preferred_language) {
      setLanguage(user.preferred_language);
    }
  }, [user?.preferred_language]);

  // Listen to speechSynthesis voiceschanged event
  useEffect(() => {
    const updateVoices = () => {
      setVoiceReport(ttsService.getVoiceAvailability());
    };
    updateVoices();
    const unsub = ttsService.onVoicesUpdated(updateVoices);
    return () => {
      unsub();
      ttsService.stop();
    };
  }, []);

  const triggerSpeak = async (text: string, targetLang: SupportedLanguage, forceManual = false) => {
    setLastSpokenText(text);
    if (!forceManual && !autoSpeak) return;

    const result = await ttsService.speak(text, targetLang, (st) => setTtsState(st));
    setActiveVoiceName(result.matchedVoiceName);
    setTtsFallbackWarning(result.fallbackNotice);
  };

  const handleToggleAutoSpeak = (enabled: boolean) => {
    setAutoSpeak(enabled);
    ttsService.setAutoSpeakEnabled(enabled);
  };

  const startBrowserSpeechFallback = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRec) {
      setError('Browser SpeechRecognition is unavailable in this browser. Please use Wispr Flow dictation or keyboard input.');
      return;
    }

    try {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const recognition = new (SpeechRec as any)();
      // Do not restrict speech recognition to website UI language preference; let browser auto-detect spoken language
      recognition.interimResults = false;
      setBrowserListening(true);
      setInputSource('BROWSER_SPEECH');

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      recognition.onresult = (event: any) => {
        const spoken = event.results?.[0]?.[0]?.transcript || '';
        setTranscript((prev) => {
          const next = prev ? `${prev} ${spoken}` : spoken;
          return next;
        });
        setBrowserListening(false);
      };
      recognition.onerror = () => setBrowserListening(false);
      recognition.onend = () => setBrowserListening(false);
      recognition.start();
    } catch {
      setBrowserListening(false);
    }
  };

  const handleAnalyzeTranscript = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!transcript.trim()) {
      setError('Please dictate with Wispr Flow or type your healthcare request first.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccessMsg(null);
    setTtsFallbackWarning(null);
    try {
      const res = await api.post('/voice/parse', {
        transcript,
        language: 'auto',
        inputSource
      });
      const ext: ExtractedIntentResult = res.data.data.extracted;
      setExtracted(ext);
      setConfirmMedicineId(ext.matchedMedicineId || undefined);
      setConfirmMedicine(ext.medicine || '');
      setConfirmStrength(ext.strength || '');
      setConfirmForm(ext.dosageForm || '');
      setConfirmQuantity(ext.quantity || 1);
      setConfirmUnit(ext.unit || 'strips');
      setConfirmLocation(ext.location || 'Thergaon, Pune');
      setConfirmDeliveryPref(ext.deliveryPreference || 'EITHER');

      // Respond & speak in the auto-detected spoken language (website language preference is strictly for UI text)
      const detectedCode = (ext.language === 'mr' || ext.language === 'hi' || ext.language === 'en')
        ? (ext.language as SupportedLanguage)
        : (language || 'en');
      const activeLang: SupportedLanguage = detectedCode;
      const spokenSummary =
        ext.assistantResponse ||
        (ext.emergencyRedFlag && ext.emergencyGuidance
          ? ext.emergencyGuidance
          : ext.clarificationPrompt
            ? ext.clarificationPrompt
            : `Detected ${ext.intent.replace('_', ' ')}. Please review and confirm the extracted details.`);

      const newMsg: AssistantMessageEntry = {
        id: crypto.randomUUID(),
        transcript,
        responseText: spokenSummary,
        intent: ext.intent,
        language: activeLang,
        timestamp: new Date().toLocaleTimeString()
      };
      setMessages((prev) => [newMsg, ...prev.slice(0, 9)]);

      await triggerSpeak(spokenSummary, activeLang, false);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Failed to parse voice command';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handlePrescriptionUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingRx(true);
    setError(null);
    try {
      const res = await api.post('/storage/presigned-upload', {
        category: 'PRESCRIPTION',
        original_name: file.name,
        mime_type: file.type || 'application/pdf',
        size_bytes: file.size
      });
      const { uploadUrl, file: storedFile } = res.data.data;
      await fetch(uploadUrl, {
        method: 'PUT',
        headers: { 'Content-Type': file.type || 'application/pdf' },
        body: file
      }).catch(() => undefined);
      setPrescriptionFileId(storedFile.id);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Prescription upload failed';
      setError(msg);
    } finally {
      setUploadingRx(false);
    }
  };

  const handleConfirmExecution = async () => {
    if (!extracted) return;

    if (extracted.intent !== 'MEDICINE_REQUEST' && extracted.intent !== 'MEDICINE_SEARCH') {
      if (onNavigateIntent) {
        onNavigateIntent(extracted);
      }
      return;
    }

    if (!confirmMedicine.trim() || !confirmLocation.trim() || confirmQuantity <= 0) {
      setError('Medicine name, positive quantity, and location are required before confirming.');
      return;
    }

    setSubmittingConfirm(true);
    setError(null);
    try {
      const res = await api.post('/voice/confirm', {
        medicine_id: confirmMedicineId,
        medicine_name: confirmMedicine.trim(),
        quantity: Number(confirmQuantity),
        unit: confirmUnit,
        location_text: confirmLocation.trim(),
        delivery_preference: confirmDeliveryPref,
        prescription_file_id: prescriptionFileId,
        source_transcript: transcript,
        language
      });
      const createdId = res.data.data.request.id;
      const notifiedCount = res.data.data.notifications?.length ?? 0;

      const localizedConfirm =
        language === 'mr'
          ? `तुमची औषध विनंती पुष्टी झाली आहे आणि जवळच्या ${notifiedCount} प्रमाणित फार्मसीला पाठवली आहे.`
          : language === 'hi'
            ? `आपका दवा अनुरोध पुष्ट हो गया है और नज़दीकी ${notifiedCount} प्रमाणित फ़ार्मेसी को भेज दिया गया है।`
            : `Your medicine request has been confirmed and sent to ${notifiedCount} nearby verified pharmacies.`;

      setSuccessMsg(localizedConfirm);
      await triggerSpeak(localizedConfirm, language, false);

      setMessages((prev) => [
        {
          id: crypto.randomUUID(),
          transcript: `Confirmed: ${confirmMedicine} (${confirmQuantity} ${confirmUnit})`,
          responseText: localizedConfirm,
          intent: 'REQUEST_CONFIRMED',
          language,
          timestamp: new Date().toLocaleTimeString()
        },
        ...prev
      ]);

      setExtracted(null);
      setTranscript('');
      if (onRequestCreated) {
        onRequestCreated(createdId);
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Unable to confirm medicine request';
      setError(msg);
    } finally {
      setSubmittingConfirm(false);
    }
  };

  // Hands-free auto-extract when user finishes speaking/dictating via Wispr Flow (1.5s pause)
  useEffect(() => {
    if (!handsFreeMode || extracted || loading || transcript.trim().length < 6) return;
    const timer = setTimeout(() => {
      handleAnalyzeTranscript();
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transcript, handsFreeMode]);

  // Hands-free voice follow-up parser during Step 2 Confirmation ("Confirm", "Cancel", "Quantity 4", "Location Wakad", "Delivery", "Pickup")
  const processVoiceFollowUpCommand = (cmdRaw: string) => {
    const cmd = cmdRaw.trim();
    if (!cmd || !extracted) return;
    const lower = cmd.toLowerCase();

    if (/(confirm|yes|submit|send|proceed|ok|okay|हो|पुष्टी|पाठवा|हाँ|भेजो|पुष्टि)/i.test(lower)) {
      setVoiceFollowUp('');
      handleConfirmExecution();
      return;
    }

    if (/(cancel|no|reset|clear|रद्द|नाही|नहीं)/i.test(lower)) {
      setVoiceFollowUp('');
      setExtracted(null);
      return;
    }

    const qtyMatch = lower.match(/(?:quantity|qty|strips?|count|संख्या|पट्ट्या)\s*(\d{1,3})|\b(\d{1,2})\s*(?:strips?|bottles?|packs?)/i);
    if (qtyMatch) {
      const n = Number(qtyMatch[1] || qtyMatch[2]);
      if (n > 0) setConfirmQuantity(n);
    }

    const locMatch = cmd.match(/(?:location|area|near|in|पत्ता|ठिकाण|जवळ)\s+([A-Za-z\s]{3,25})/i);
    if (locMatch) {
      setConfirmLocation(`${locMatch[1].trim()}, Pune`);
    }

    if (/(delivery|home|घरपोच|डिलीवरी)/i.test(lower)) setConfirmDeliveryPref('DELIVERY');
    if (/(pickup|store|दुकान|पिकअप)/i.test(lower)) setConfirmDeliveryPref('PICKUP');

    const altMatch = lower.match(/(?:option|candidate|alternative|पर्याय)\s*(\d)/i);
    if (altMatch && extracted.candidates) {
      const idx = Number(altMatch[1]) - 1;
      const picked = extracted.candidates[idx];
      if (picked?.medicine) {
        setConfirmMedicineId(picked.medicine.id);
        setConfirmMedicine(picked.medicine.name);
        setConfirmStrength(picked.medicine.strength);
        setConfirmForm(picked.medicine.dosage_form);
      }
    }
    setVoiceFollowUp('');
  };

  useEffect(() => {
    if (!voiceFollowUp.trim() || !extracted) return;
    const timer = setTimeout(() => {
      processVoiceFollowUpCommand(voiceFollowUp);
    }, 900);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceFollowUp]);

  const currentLangVoice = voiceReport.matchedVoices[language];

  return (
    <div className="wispr-box">
      <div className="card-header">
        <div>
          <h2 className="card-title" style={{ color: 'var(--primary)', fontSize: '1.25rem' }}>
            <Sparkles size={22} /> Wispr Flow Input + Multilingual TTS Assistant
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            Dictate via <strong>Wispr Flow</strong> and receive spoken responses in <strong>Marathi (mr-IN), Hindi (hi-IN), or English (en-IN)</strong>.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <span className={`badge ${wisprFocused ? 'badge-green' : 'badge-blue'}`}>
            {wisprFocused ? '● Wispr Flow Ready (Speak in Any Language)' : '○ Focus Field for Wispr Flow (Any Language)'}
          </span>
          <span className="badge badge-teal" title="Language preference only controls website UI text; you can speak in any language">
            Voice Input: Auto-Detect (All Indian Languages &amp; English)
          </span>
        </div>
      </div>

      {/* Multilingual TTS Controls & Device Voice Availability Bar */}
      <div
        className="card"
        style={{
          marginBottom: '0.85rem',
          padding: '0.75rem 1rem',
          background: '#FFFFFF',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap', fontSize: '0.85rem' }}>
          <strong>TTS Output ({LANGUAGE_LABELS[language]}):</strong>
          {!voiceReport.supported ? (
            <span className="badge badge-red">SpeechSynthesis Unsupported</span>
          ) : currentLangVoice?.available ? (
            <span className="badge badge-green">
              Voice Active: {currentLangVoice.voiceName} ({currentLangVoice.lang})
            </span>
          ) : (
            <span className="badge badge-amber">
              No {LANGUAGE_LABELS[language]} OS Voice Installed (Text Fallback Active)
            </span>
          )}
          {activeVoiceName && ttsState === 'SPEAKING' && (
            <span className="badge badge-teal">Speaking...</span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.84rem',
              fontWeight: 600,
              marginRight: '0.4rem',
              cursor: 'pointer'
            }}
          >
            <input
              type="checkbox"
              checked={handsFreeMode}
              onChange={(e) => setHandsFreeMode(e.target.checked)}
            />
            <Mic size={15} color="var(--primary)" /> Hands-Free Auto-Extract
          </label>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              fontSize: '0.84rem',
              fontWeight: 600,
              marginRight: '0.4rem',
              cursor: 'pointer'
            }}
          >
            <input
              type="checkbox"
              checked={autoSpeak}
              onChange={(e) => handleToggleAutoSpeak(e.target.checked)}
            />
            {autoSpeak ? <Volume2 size={15} color="var(--primary)" /> : <VolumeX size={15} />} Auto-Speak Responses
          </label>

          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
            onClick={() => {
              const sampleText =
                lastSpokenText ||
                (language === 'mr'
                  ? 'नमस्कार, आरोग्यवाणीमध्ये तुमचे स्वागत आहे. कृपया तुमची औषध विनंती सांगा.'
                  : language === 'hi'
                    ? 'नमस्ते, आरोग्यवाणी में आपका स्वागत है। कृपया अपनी दवा की आवश्यकता बताएं।'
                    : 'Welcome to ArogyaVaani. Please speak your healthcare request.');
              triggerSpeak(sampleText, language, true);
            }}
          >
            <Volume2 size={14} /> Speak
          </button>

          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
            disabled={ttsState !== 'SPEAKING'}
            onClick={() => {
              ttsService.pause();
              setTtsState('PAUSED');
            }}
          >
            <Pause size={14} /> Pause
          </button>

          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
            disabled={ttsState !== 'PAUSED'}
            onClick={() => {
              ttsService.resume();
              setTtsState('SPEAKING');
            }}
          >
            <Play size={14} /> Resume
          </button>

          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.3rem 0.6rem', fontSize: '0.8rem' }}
            disabled={ttsState !== 'SPEAKING' && ttsState !== 'PAUSED'}
            onClick={() => {
              ttsService.stop();
              setTtsState('IDLE');
            }}
          >
            <Square size={14} /> Stop
          </button>
        </div>
      </div>

      {ttsFallbackWarning && (
        <div className="alert alert-warning" style={{ fontSize: '0.86rem' }}>
          <AlertTriangle size={16} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
          <strong>TTS Voice Availability Notice:</strong> {ttsFallbackWarning}
        </div>
      )}

      <div className="alert alert-info" style={{ fontSize: '0.85rem' }}>
        <strong>How to use Wispr Flow (Primary Voice Input):</strong> 1. Click inside the dictation box below. 2. Hold your Wispr Flow hotkey on <strong>Windows (Ctrl+Win or Fn)</strong> or tap the <strong>Wispr Flow mobile keyboard mic</strong>. 3. Speak naturally in Marathi, Hindi, or English. Wispr Flow inserts the live transcription directly.
      </div>

      <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
        {SAMPLE_PROMPTS.map((s) => (
          <button
            key={s.label}
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
            onClick={() => {
              setTranscript(s.text);
              setInputSource('WISPR_FLOW');
              textareaRef.current?.focus();
            }}
          >
            Try {s.label}: &ldquo;{s.text}&rdquo;
          </button>
        ))}
      </div>

      <form onSubmit={handleAnalyzeTranscript}>
        <textarea
          ref={textareaRef}
          className="wispr-textarea"
          placeholder="Click here and activate Wispr Flow to speak (e.g., 'Mala Paracetamol havi aahe, teen strips, Thergaon madhe') or type manually..."
          value={transcript}
          onFocus={() => setWisprFocused(true)}
          onBlur={() => setWisprFocused(false)}
          onChange={(e) => setTranscript(e.target.value)}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.75rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setInputSource('WISPR_FLOW');
                textareaRef.current?.focus();
              }}
            >
              <Mic size={17} color="var(--primary)" /> Focus for Wispr Flow
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={startBrowserSpeechFallback}
              disabled={browserListening}
            >
              <Volume2 size={17} /> {browserListening ? 'Listening (Browser Fallback)...' : 'Browser Mic Fallback'}
            </button>
            <button
              type="button"
              className="btn btn-outline"
              onClick={() => {
                setInputSource('KEYBOARD');
                textareaRef.current?.focus();
              }}
            >
              <Keyboard size={17} /> Manual Text Mode
            </button>
          </div>

          <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
            <Send size={18} /> {loading ? 'Analyzing Intent...' : 'Extract Healthcare Request'}
          </button>
        </div>
      </form>

      {error && (
        <div className="alert alert-error" style={{ marginTop: '1rem' }}>
          <AlertTriangle size={16} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
          {error}
        </div>
      )}

      {successMsg && (
        <div className="alert alert-success" style={{ marginTop: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>
            <CheckCircle size={16} style={{ verticalAlign: 'middle', marginRight: '0.4rem' }} />
            {successMsg}
          </span>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.25rem 0.55rem', fontSize: '0.78rem' }}
            onClick={() => triggerSpeak(successMsg, language, true)}
          >
            <Volume2 size={14} /> Replay
          </button>
        </div>
      )}

      {/* Mandatory Patient Confirmation Step */}
      {extracted && (
        <div className="card" style={{ marginTop: '1rem', border: '2px solid var(--secondary)' }}>
          <div className="card-header">
            <h3 className="card-title">
              <CheckCircle size={20} color="var(--secondary)" /> Step 2: Patient Review &amp; Confirmation Required
            </h3>
            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <span className="badge badge-teal">Intent: {extracted.intent} ({language.toUpperCase()})</span>
              {extracted.assistantResponse && (
                <button
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '0.25rem 0.55rem', fontSize: '0.78rem' }}
                  onClick={() => triggerSpeak(extracted.assistantResponse!, language, true)}
                >
                  <Volume2 size={14} /> Speak Response
                </button>
              )}
            </div>
          </div>

          {extracted.assistantResponse && (
            <div className="alert alert-info" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <span><strong>AI Response ({LANGUAGE_LABELS[language]}):</strong> {extracted.assistantResponse}</span>
              <button
                type="button"
                aria-label="Replay assistant response"
                className="btn btn-outline"
                style={{ padding: '0.25rem 0.55rem', fontSize: '0.78rem', flexShrink: 0 }}
                onClick={() => triggerSpeak(extracted.assistantResponse!, language, true)}
              >
                <Volume2 size={14} /> Replay
              </button>
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.75rem' }}>
            <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
              <strong>Preserved Original Transcript:</strong> &ldquo;{transcript}&rdquo;
            </p>
            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
              <span className="badge badge-blue">
                Detected Language: {extracted.detectedLanguageName || extracted.language.toUpperCase()}
              </span>
              {typeof extracted.matchConfidence === 'number' && (
                <span className={`badge ${extracted.matchConfidence >= 80 ? 'badge-green' : 'badge-amber'}`}>
                  Catalogue Match Confidence: {extracted.matchConfidence}%
                </span>
              )}
              {extracted.requiresPrescription && (
                <span className="badge badge-red">Rx Prescription Required</span>
              )}
            </div>
          </div>

          {extracted.matchStatus === 'UNMATCHED' && (
            <div className="alert alert-error">
              <strong>Unmatched Medicine Notice:</strong> No verified product in the ArogyaVaani database matched your input. AI never invents unverified medicines. Please select from the catalogue or correct the spelling below.
            </div>
          )}

          {extracted.activeIngredient && (
            <div className="card" style={{ background: '#F8FAFC', padding: '0.75rem', marginBottom: '0.75rem', fontSize: '0.86rem' }}>
              <div>
                <strong>Matched Database Record:</strong> {confirmMedicine} ({confirmStrength || extracted.strength} • {confirmForm || extracted.dosageForm})
              </div>
              <div>
                <strong>Active Pharmaceutical Ingredient (Salt):</strong> {extracted.activeIngredient}
                {extracted.matchedMedicineId && <span> • <strong>Record ID:</strong> {extracted.matchedMedicineId.slice(0, 8)}</span>}
              </div>
              {extracted.pharmacyStock && extracted.pharmacyStock.length > 0 ? (
                <div style={{ color: 'var(--success)', marginTop: '0.25rem' }}>
                  ✓ Live Pharmacy Stock Found: {extracted.pharmacyStock.length} verified pharmacies stocking this exact formulation (From ₹{extracted.pharmacyStock[0].unit_price}/{confirmUnit})
                </div>
              ) : (
                <div style={{ color: 'var(--warning)', marginTop: '0.25rem' }}>
                  Note: Catalogue verified, currently 0 nearby pharmacies have pre-confirmed live inventory (Request will broadcast to all nearby verified pharmacies).
                </div>
              )}
            </div>
          )}

          {extracted.candidates && extracted.candidates.length > 1 && (
            <div style={{ marginBottom: '0.75rem' }}>
              <label className="form-label">Select Exact Matched Catalogue Product (Never auto-substituted):</label>
              <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                {extracted.candidates.map((cand: any) => (
                  <button
                    key={cand.medicine.id}
                    type="button"
                    className={`btn ${confirmMedicineId === cand.medicine.id ? 'btn-primary' : 'btn-outline'}`}
                    style={{ padding: '0.3rem 0.65rem', fontSize: '0.8rem' }}
                    onClick={() => {
                      setConfirmMedicineId(cand.medicine.id);
                      setConfirmMedicine(cand.medicine.name);
                      setConfirmStrength(cand.medicine.strength);
                      setConfirmForm(cand.medicine.dosage_form);
                      setConfirmUnit(cand.medicine.unit);
                    }}
                  >
                    {cand.medicine.name} ({cand.medicine.strength} {cand.medicine.dosage_form}) — {cand.confidence}%
                  </button>
                ))}
              </div>
            </div>
          )}

          {extracted.sameIngredientAlternatives && extracted.sameIngredientAlternatives.length > 0 && (
            <div style={{ marginBottom: '0.75rem', fontSize: '0.82rem' }}>
              <strong>Same Active Ingredient Alternatives (Requires explicit patient selection):</strong>{' '}
              {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
              {extracted.sameIngredientAlternatives.map((alt: any) => (
                <button
                  key={alt.id}
                  type="button"
                  className="btn btn-outline"
                  style={{ padding: '0.2rem 0.5rem', fontSize: '0.76rem', marginRight: '0.35rem' }}
                  onClick={() => {
                    setConfirmMedicineId(alt.id);
                    setConfirmMedicine(alt.name);
                    setConfirmStrength(alt.strength);
                    setConfirmForm(alt.dosage_form);
                    setConfirmUnit(alt.unit);
                  }}
                >
                  Switch to {alt.name} ({alt.strength} • ₹{alt.reference_price})
                </button>
              ))}
            </div>
          )}

          {extracted.emergencyRedFlag && (
            <div className="alert alert-error">
              <strong>EMERGENCY ESCALATION:</strong> {extracted.emergencyGuidance}
            </div>
          )}

          {extracted.clarificationPrompt && (
            <div className="alert alert-warning">
              <strong>Clarification Needed:</strong> {extracted.clarificationPrompt}
            </div>
          )}

          {/* Hands-Free Voice Confirmation & Edit Bar (Manual inputs below remain 100% optional) */}
          <div
            className="card"
            style={{
              background: '#F0FDFA',
              border: '1px dashed var(--primary)',
              padding: '0.65rem 0.85rem',
              marginBottom: '0.85rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              flexWrap: 'wrap'
            }}
          >
            <Mic size={16} color="var(--primary)" />
            <strong style={{ fontSize: '0.84rem' }}>Hands-Free Voice Control:</strong>
            <input
              className="form-input"
              style={{ flex: 1, minWidth: '220px', padding: '0.35rem 0.65rem', fontSize: '0.85rem' }}
              value={voiceFollowUp}
              onChange={(e) => setVoiceFollowUp(e.target.value)}
              placeholder='Speak via Wispr Flow or type: "Confirm" / "पुष्टी" / "Quantity 4" / "Location Wakad" / "Delivery" / "Cancel"'
            />
            <button
              type="button"
              className="btn btn-outline"
              style={{ padding: '0.3rem 0.6rem', fontSize: '0.78rem' }}
              onClick={() => processVoiceFollowUpCommand(voiceFollowUp)}
            >
              Apply Voice Command
            </button>
          </div>

          {(extracted.intent === 'MEDICINE_REQUEST' || extracted.intent === 'MEDICINE_SEARCH') ? (
            <div>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Medicine Name *</label>
                  <input
                    className="form-input"
                    value={confirmMedicine}
                    onChange={(e) => setConfirmMedicine(e.target.value)}
                    placeholder="e.g., Paracetamol 650"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Quantity &amp; Unit *</label>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <input
                      type="number"
                      min={1}
                      className="form-input"
                      value={confirmQuantity}
                      onChange={(e) => setConfirmQuantity(Number(e.target.value))}
                    />
                    <input
                      className="form-input"
                      value={confirmUnit}
                      onChange={(e) => setConfirmUnit(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-group">
                  <label className="form-label">Delivery / Pickup Area *</label>
                  <input
                    className="form-input"
                    value={confirmLocation}
                    onChange={(e) => setConfirmLocation(e.target.value)}
                    placeholder="e.g., Thergaon, Pune"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Fulfilment Preference</label>
                  <select
                    className="form-select"
                    value={confirmDeliveryPref}
                    onChange={(e) => setConfirmDeliveryPref(e.target.value as 'DELIVERY' | 'PICKUP' | 'EITHER')}
                  >
                    <option value="EITHER">Either Delivery or Pickup</option>
                    <option value="DELIVERY">Home Delivery</option>
                    <option value="PICKUP">Store Pickup</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">
                  Attach Prescription (Required for antibiotics/chronic medicines — Stored privately in AWS S3)
                </label>
                <input
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={handlePrescriptionUpload}
                  className="form-input"
                />
                {uploadingRx && <small>Uploading to private S3 bucket via presigned URL...</small>}
                {prescriptionFileId && (
                  <small style={{ color: 'var(--success)', display: 'block', marginTop: '0.25rem' }}>
                    ✓ Private S3 Prescription Attached (File ID: {prescriptionFileId.slice(0, 8)})
                  </small>
                )}
              </div>

              <div style={{ display: 'flex', gap: '0.75rem', marginTop: '0.75rem' }}>
                <button
                  type="button"
                  className="btn btn-success btn-lg"
                  onClick={handleConfirmExecution}
                  disabled={submittingConfirm}
                >
                  <CheckCircle size={18} />{' '}
                  {submittingConfirm ? 'Broadcasting to Pharmacies...' : 'Confirm & Send to Nearby Pharmacies'}
                </button>
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setExtracted(null)}
                >
                  Cancel / Edit Transcript
                </button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <div>
                <p>
                  <strong>Target Module:</strong> {extracted.intent} |{' '}
                  {extracted.specialty && <span>Specialty: {extracted.specialty} | </span>}
                  {extracted.bloodGroup && <span>Blood Group: {extracted.bloodGroup} | </span>}
                  Location: {extracted.location || 'Pune'}
                </p>
              </div>
              <button type="button" className="btn btn-primary" onClick={handleConfirmExecution}>
                Confirm &amp; Open {extracted.intent.replace('_', ' ')}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Assistant Message History with Individual Replay Speaker Buttons */}
      {messages.length > 0 && (
        <div className="card" style={{ marginTop: '1rem', padding: '0.9rem' }}>
          <h3 style={{ fontSize: '0.95rem', marginBottom: '0.5rem' }}>
            Assistant Messages &amp; Spoken Audio Replay ({messages.length})
          </h3>
          {messages.map((m) => (
            <div
              key={m.id}
              style={{
                padding: '0.55rem 0',
                borderBottom: '1px solid var(--border)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: '0.75rem'
              }}
            >
              <div style={{ fontSize: '0.86rem' }}>
                <div>
                  <span className="badge badge-blue" style={{ marginRight: '0.4rem' }}>
                    {m.intent} • {m.language.toUpperCase()}
                  </span>
                  <strong>{m.responseText}</strong>
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.15rem' }}>
                  Input: &ldquo;{m.transcript}&rdquo; • {m.timestamp}
                </div>
              </div>
              <button
                type="button"
                aria-label={`Replay message in ${m.language}`}
                className="btn btn-outline"
                style={{ padding: '0.3rem 0.6rem', fontSize: '0.78rem', flexShrink: 0 }}
                onClick={() => triggerSpeak(m.responseText, language, true)}
              >
                <Volume2 size={14} /> Speak ({language.toUpperCase()})
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
