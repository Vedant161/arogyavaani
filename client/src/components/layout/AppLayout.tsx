import React, { useEffect, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { HeartPulse, LogOut, User, Globe, Mic, Volume2, Send } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { SupportedLanguage, ttsService } from '../../services/tts';

const NAV_I18N: Record<
  SupportedLanguage,
  {
    dashboard: string;
    assistant: string;
    medicines: string;
    requests: string;
    orders: string;
    hospitals: string;
    doctors: string;
    blood: string;
    chw: string;
    ledger: string;
    addresses: string;
    profile: string;
    logout: string;
  }
> = {
  en: {
    dashboard: 'Dashboard',
    assistant: 'Voice Assistant',
    medicines: 'Medicines',
    requests: 'Requests',
    orders: 'Orders',
    hospitals: 'Hospitals',
    doctors: 'Doctors',
    blood: 'Blood Aid',
    chw: 'Rural CHW Mode',
    ledger: 'Payments',
    addresses: 'Addresses',
    profile: 'Profile',
    logout: 'Logout'
  },
  hi: {
    dashboard: 'डैशबोर्ड',
    assistant: 'वाइस सहायक',
    medicines: 'दवाइयाँ',
    requests: 'अनुरोध',
    orders: 'ऑर्डर',
    hospitals: 'अस्पताल',
    doctors: 'डॉक्टर',
    blood: 'रक्त सहायता',
    chw: 'ग्रामीण आशा मोड',
    ledger: 'भुगतान खाता',
    addresses: 'पते',
    profile: 'प्रोफ़ाइल',
    logout: 'लॉगआउट'
  },
  mr: {
    dashboard: 'डॅशबोर्ड',
    assistant: 'व्हॉइस सहाय्यक',
    medicines: 'औषधे',
    requests: 'विनंत्या',
    orders: 'ऑर्डर्स',
    hospitals: 'रुग्णालये',
    doctors: 'डॉक्टर',
    blood: 'रक्त मदत',
    chw: 'ग्रामीण आशा मोड',
    ledger: 'पेमेंट हिशोब',
    addresses: 'पत्ते',
    profile: 'प्रोफाईल',
    logout: 'लॉगआउट'
  }
};

export interface GlobalVoiceCommandIntent {
  type: 'NAVIGATE' | 'LANGUAGE' | 'READ_PAGE' | 'CLICK_ACTION' | 'LOGOUT' | 'ASSISTANT_QUERY';
  route?: string;
  language?: SupportedLanguage;
  actionKeyword?: string;
  spokenFeedback: Record<SupportedLanguage, string>;
}

/**
 * Pure parser for app-wide hands-free voice commands (Marathi, Hindi, English).
 * Allows operating navigation, language switching, page readouts, and primary actions by voice
 * while keeping manual UI interaction 100% optional.
 */
export function parseGlobalVoiceCommand(
  rawText: string,
  role: 'PATIENT' | 'VENDOR' | 'ADMIN' | 'CHW' = 'PATIENT'
): GlobalVoiceCommandIntent | null {
  const text = rawText.trim();
  if (!text) return null;
  const lower = text.toLowerCase();

  // 1. Language switch commands
  if (/(marathi|मराठी)/i.test(lower) && lower.length < 35) {
    return {
      type: 'LANGUAGE',
      language: 'mr',
      spokenFeedback: {
        mr: 'भाषा मराठी निवडली आहे.',
        hi: 'मराठी भाषा चुनी गई है।',
        en: 'Switched language to Marathi.'
      }
    };
  }
  if (/(hindi|हिन्दी|हिंदी)/i.test(lower) && lower.length < 35) {
    return {
      type: 'LANGUAGE',
      language: 'hi',
      spokenFeedback: {
        mr: 'हिंदी भाषा निवडली आहे.',
        hi: 'हिन्दी भाषा चुनी गई है।',
        en: 'Switched language to Hindi.'
      }
    };
  }
  if (/(english|इंग्रजी|अंग्रेजी)/i.test(lower) && lower.length < 35) {
    return {
      type: 'LANGUAGE',
      language: 'en',
      spokenFeedback: {
        mr: 'इंग्रजी भाषा निवडली आहे.',
        hi: 'अंग्रेजी भाषा चुनी गई है।',
        en: 'Switched language to English.'
      }
    };
  }

  // 2. Read / Speak current page aloud
  if (/(read page|speak page|read screen|read aloud|वाचा|पान वाचा|पढ़ो|पेज पढ़ो)/i.test(lower)) {
    return {
      type: 'READ_PAGE',
      spokenFeedback: {
        mr: 'सध्याच्या पानावरील माहिती वाचत आहे.',
        hi: 'वर्तमान पृष्ठ की जानकारी पढ़ी जा रही है।',
        en: 'Reading current page summary.'
      }
    };
  }

  // 3. Logout command
  if (/(logout|log out|sign out|लॉगआउट|बाहेर पडा)/i.test(lower)) {
    return {
      type: 'LOGOUT',
      spokenFeedback: {
        mr: 'लॉगआउट करत आहे.',
        hi: 'लॉगआउट किया जा रहा है।',
        en: 'Logging out.'
      }
    };
  }

  // 4. Page-level button triggers (Pay, Confirm, Select Quote, Submit Quote, Verify, Cancel)
  if (/(pay now|pay order|make payment|पेमेंट करा|पैसे भरा|भुगतान करें)/i.test(lower)) {
    return {
      type: 'CLICK_ACTION',
      actionKeyword: 'pay',
      spokenFeedback: {
        mr: 'पेमेंट प्रक्रिया सुरू करत आहे.',
        hi: 'भुगतान प्रक्रिया शुरू की जा रही है।',
        en: 'Triggering payment action.'
      }
    };
  }
  if (/(select quote|accept quote|choose vendor|कोटेशन निवडा|फार्मसी निवडा|कोटेशन चुनें)/i.test(lower)) {
    return {
      type: 'CLICK_ACTION',
      actionKeyword: 'select',
      spokenFeedback: {
        mr: 'फार्मसी कोटेशन निवडत आहे.',
        hi: 'फार्मेसी कोटेशन चुना जा रहा है।',
        en: 'Selecting pharmacy quotation.'
      }
    };
  }
  if (/(confirm request|submit form|send quotation|approve vendor|पुष्टी करा|सबमिट करा)/i.test(lower)) {
    return {
      type: 'CLICK_ACTION',
      actionKeyword: 'confirm',
      spokenFeedback: {
        mr: 'कृती पूर्ण करत आहे.',
        hi: 'कार्रवाई पूरी की जा रही है।',
        en: 'Executing confirmation action.'
      }
    };
  }

  // 5. Role-aware Navigation commands
  const prefix = role === 'VENDOR' ? '/vendor' : role === 'ADMIN' ? '/admin' : '/patient';

  if (/(dashboard|home|overview|डॅशबोर्ड|डैशबोर्ड|मुख्य पान)/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      route: `${prefix}/dashboard`,
      spokenFeedback: {
        mr: 'डॅशबोर्ड उघडत आहे.',
        hi: 'डैशबोर्ड खोला जा रहा है।',
        en: 'Opening dashboard.'
      }
    };
  }
  if (/(voice assistant|wispr|assistant|व्हॉइस सहाय्यक|वाइस सहायक)/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      route: '/patient/assistant',
      spokenFeedback: {
        mr: 'व्हॉइस सहाय्यक उघडत आहे.',
        hi: 'वाइस सहायक खोला जा रहा है।',
        en: 'Opening Voice Assistant.'
      }
    };
  }
  if (/(inventory|stock|इन्व्हेंटरी|स्टॉक)/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      route: '/vendor/inventory',
      spokenFeedback: {
        mr: 'औषध साठा पान उघडत आहे.',
        hi: 'इन्वेंटरी पृष्ठ खोला जा रहा है।',
        en: 'Opening pharmacy inventory.'
      }
    };
  }
  if (/(verify vendors|vendors|फार्मसी पडताळणी|विक्रेता)/i.test(lower) && role === 'ADMIN') {
    return {
      type: 'NAVIGATE',
      route: '/admin/vendors',
      spokenFeedback: {
        mr: 'विक्रेता पडताळणी पान उघडत आहे.',
        hi: 'विक्रेता सत्यापन पृष्ठ खोला जा रहा है।',
        en: 'Opening vendor verification.'
      }
    };
  }
  if (/(medicines|catalogue|search medicine|औषधे|दवाइयाँ)/i.test(lower) && lower.length < 35) {
    return {
      type: 'NAVIGATE',
      route: '/patient/medicines',
      spokenFeedback: {
        mr: 'औषधे यादी उघडत आहे.',
        hi: 'दवाइयों की सूची खोली जा रही है।',
        en: 'Opening medicines catalogue.'
      }
    };
  }
  if (/(requests|my requests|incoming requests|विनंत्या|अनुरोध)/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      route: `${prefix}/requests`,
      spokenFeedback: {
        mr: 'विनंत्या पान उघडत आहे.',
        hi: 'अनुरोध पृष्ठ खोला जा रहा है।',
        en: 'Opening requests.'
      }
    };
  }
  if (/(orders|my orders|track order|ऑर्डर्स|ऑर्डर)/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      route: `${prefix}/orders`,
      spokenFeedback: {
        mr: 'ऑर्डर्स पान उघडत आहे.',
        hi: 'ऑर्डर पृष्ठ खोला जा रहा है।',
        en: 'Opening orders.'
      }
    };
  }
  if (/(hospitals|nearby hospital|clinic|रुग्णालये|अस्पताल|दवाखाना)/i.test(lower) && lower.length < 35) {
    return {
      type: 'NAVIGATE',
      route: '/patient/hospitals',
      spokenFeedback: {
        mr: 'रुग्णालये नकाशा उघडत आहे.',
        hi: 'अस्पताल पृष्ठ खोला जा रहा है।',
        en: 'Opening nearby hospitals.'
      }
    };
  }
  if (/(doctors|doctor|appointments|डॉक्टर)/i.test(lower) && lower.length < 35) {
    return {
      type: 'NAVIGATE',
      route: '/patient/doctors',
      spokenFeedback: {
        mr: 'डॉक्टर पान उघडत आहे.',
        hi: 'डॉक्टर पृष्ठ खोला जा रहा है।',
        en: 'Opening doctors directory.'
      }
    };
  }
  if (/(blood|blood bank|रक्त|ब्लड बँक)/i.test(lower) && lower.length < 35) {
    return {
      type: 'NAVIGATE',
      route: '/patient/blood',
      spokenFeedback: {
        mr: 'रक्त मदत पान उघडत आहे.',
        hi: 'रक्त सहायता पृष्ठ खोला जा रहा है।',
        en: 'Opening blood aid.'
      }
    };
  }
  if (/(chw|asha|rural|ग्रामीण|आशा)/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      route: '/patient/chw',
      spokenFeedback: {
        mr: 'ग्रामीण आशा मोड उघडत आहे.',
        hi: 'ग्रामीण आशा मोड खोला जा रहा है।',
        en: 'Opening Rural CHW mode.'
      }
    };
  }
  if (/(ledger|transactions|payments|हिशोब|खाता)/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      route: role === 'ADMIN' ? '/admin/transactions' : '/patient/transactions',
      spokenFeedback: {
        mr: 'पेमेंट हिशोब पान उघडत आहे.',
        hi: 'लेनदेन खाता खोला जा रहा है।',
        en: 'Opening transparent transaction ledger.'
      }
    };
  }
  if (/(addresses|address|पत्ते|पता)/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      route: '/patient/addresses',
      spokenFeedback: {
        mr: 'पत्ते पान उघडत आहे.',
        hi: 'पते पृष्ठ खोला जा रहा है।',
        en: 'Opening saved addresses.'
      }
    };
  }
  if (/(profile|my profile|account|प्रोफाईल|प्रोफ़ाइल)/i.test(lower)) {
    return {
      type: 'NAVIGATE',
      route: role === 'VENDOR' ? '/vendor/profile' : '/patient/profile',
      spokenFeedback: {
        mr: 'प्रोफाईल पान उघडत आहे.',
        hi: 'प्रोफ़ाइल पृष्ठ खोला जा रहा है।',
        en: 'Opening user profile.'
      }
    };
  }

  // 6. Natural speech medicine/healthcare query from anywhere in the app -> route to Voice AI Assistant
  return {
    type: 'ASSISTANT_QUERY',
    route: `/patient/assistant?voice=${encodeURIComponent(text)}`,
    spokenFeedback: {
      mr: 'तुमची आरोग्य विनंती व्हॉइस सहाय्यकाकडे पाठवत आहे.',
      hi: 'आपका स्वास्थ्य अनुरोध वाइस सहायक को भेजा जा रहा है।',
      en: 'Forwarding your spoken request to the Voice AI Assistant.'
    }
  };
}

export const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, logout, updateLanguagePreference } = useAuth();
  const navigate = useNavigate();

  const [voiceCmd, setVoiceCmd] = useState('');
  const [voiceStatus, setVoiceStatus] = useState<string | null>(null);
  const [listeningGlobal, setListeningGlobal] = useState(false);
  const [autoExecGlobal, setAutoExecGlobal] = useState(true);

  const lang: SupportedLanguage = user?.preferred_language || 'mr';
  const t = NAV_I18N[lang] || NAV_I18N.en;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const executeGlobalVoiceCommand = (rawInput: string) => {
    const parsed = parseGlobalVoiceCommand(rawInput, user?.role || 'PATIENT');
    if (!parsed) return;

    const feedback = parsed.spokenFeedback[lang] || parsed.spokenFeedback.en;
    setVoiceStatus(feedback);
    setVoiceCmd('');

    if (ttsService.isAutoSpeakEnabled()) {
      ttsService.speak(feedback, lang).catch(() => {});
    }

    if (parsed.type === 'LANGUAGE' && parsed.language) {
      updateLanguagePreference(parsed.language);
      return;
    }

    if (parsed.type === 'LOGOUT') {
      handleLogout();
      return;
    }

    if (parsed.type === 'READ_PAGE') {
      const mainEl = document.querySelector('main.main-container');
      const headings = Array.from(mainEl?.querySelectorAll('h1, h2, h3') || [])
        .map((h) => h.textContent?.trim())
        .filter(Boolean)
        .slice(0, 5)
        .join('. ');
      const summary = headings || feedback;
      ttsService.speak(summary, lang).catch(() => {});
      return;
    }

    if (parsed.type === 'CLICK_ACTION' && parsed.actionKeyword) {
      const buttons = Array.from(document.querySelectorAll('main.main-container button')) as HTMLButtonElement[];
      const matchBtn = buttons.find((b) =>
        !b.disabled && b.textContent?.toLowerCase().includes(parsed.actionKeyword!)
      );
      if (matchBtn) {
        matchBtn.click();
      }
      return;
    }

    if ((parsed.type === 'NAVIGATE' || parsed.type === 'ASSISTANT_QUERY') && parsed.route) {
      navigate(parsed.route);
    }
  };

  // Hands-free auto-execution 1.2s after Wispr Flow finishes dictating into the Global Voice Command Bar
  useEffect(() => {
    if (!autoExecGlobal || voiceCmd.trim().length < 3) return;
    const timer = setTimeout(() => {
      executeGlobalVoiceCommand(voiceCmd);
    }, 1200);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [voiceCmd, autoExecGlobal]);

  const startGlobalBrowserMic = () => {
    const SpeechRecognition =
      (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setVoiceStatus('Please use your microphone hotkey or type in the voice command input.');
      return;
    }

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const recognition = new (SpeechRecognition as any)();
    // Do not lock speech recognition to UI text language preference; allow speaking in any language
    recognition.interimResults = false;
    setListeningGlobal(true);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    recognition.onresult = (event: any) => {
      const text = event.results?.[0]?.[0]?.transcript || '';
      setListeningGlobal(false);
      if (text) {
        executeGlobalVoiceCommand(text);
      }
    };
    recognition.onerror = () => setListeningGlobal(false);
    recognition.onend = () => setListeningGlobal(false);
    recognition.start();
  };

  return (
    <div className="app-shell">
      <header className="top-nav">
        <Link to="/" className="brand-logo">
          <HeartPulse size={26} />
          <span>ArogyaVaani</span>
          <span className="badge badge-teal" style={{ fontSize: '0.7rem' }}>Voice-First India</span>
        </Link>

        {user ? (
          <nav className="nav-links">
            {(user.role === 'PATIENT' || user.role === 'CHW') && (
              <>
                <NavLink to="/patient/dashboard" className="nav-link">{t.dashboard}</NavLink>
                <NavLink to="/patient/assistant" className="nav-link">{t.assistant}</NavLink>
                <NavLink to="/patient/medicines" className="nav-link">{t.medicines}</NavLink>
                <NavLink to="/patient/requests" className="nav-link">{t.requests}</NavLink>
                <NavLink to="/patient/orders" className="nav-link">{t.orders}</NavLink>
                <NavLink to="/patient/hospitals" className="nav-link">{t.hospitals}</NavLink>
                <NavLink to="/patient/doctors" className="nav-link">{t.doctors}</NavLink>
                <NavLink to="/patient/blood" className="nav-link">{t.blood}</NavLink>
                <NavLink to="/patient/chw" className="nav-link">{t.chw}</NavLink>
                <NavLink to="/patient/transactions" className="nav-link">{t.ledger}</NavLink>
                <NavLink to="/patient/addresses" className="nav-link">{t.addresses}</NavLink>
                <NavLink to="/patient/profile" className="nav-link">{t.profile}</NavLink>
              </>
            )}

            {user.role === 'VENDOR' && (
              <>
                <NavLink to="/vendor/dashboard" className="nav-link">Vendor Hub</NavLink>
                <NavLink to="/vendor/requests" className="nav-link">Incoming Requests</NavLink>
                <NavLink to="/vendor/inventory" className="nav-link">Inventory</NavLink>
                <NavLink to="/vendor/orders" className="nav-link">Orders</NavLink>
                <NavLink to="/vendor/profile" className="nav-link">Pharmacy & Docs</NavLink>
              </>
            )}

            {user.role === 'ADMIN' && (
              <>
                <NavLink to="/admin/dashboard" className="nav-link">Overview</NavLink>
                <NavLink to="/admin/vendors" className="nav-link">Verify Vendors</NavLink>
                <NavLink to="/admin/patients" className="nav-link">Patients</NavLink>
                <NavLink to="/admin/requests" className="nav-link">Requests</NavLink>
                <NavLink to="/admin/orders" className="nav-link">Orders</NavLink>
                <NavLink to="/admin/transactions" className="nav-link">Ledger</NavLink>
                <NavLink to="/admin/reports" className="nav-link">Audit Reports</NavLink>
              </>
            )}

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', marginLeft: '0.4rem' }}>
              <Globe size={15} color="var(--primary)" />
              <select
                aria-label="Website Text Language Selector"
                title="Website UI text language only — you can speak voice commands in any language"
                className="form-select"
                style={{ width: 'auto', padding: '0.28rem 0.55rem', fontSize: '0.82rem' }}
                value={user.preferred_language}
                onChange={(e) => updateLanguagePreference(e.target.value as SupportedLanguage)}
              >
                <option value="mr">UI: मराठी</option>
                <option value="hi">UI: हिन्दी</option>
                <option value="en">UI: English</option>
              </select>
              <span className="badge badge-blue">
                <User size={13} /> {user.full_name.split(' ')[0]} ({user.role})
              </span>
              <button type="button" className="btn btn-outline" style={{ padding: '0.35rem 0.7rem' }} onClick={handleLogout}>
                <LogOut size={15} /> {t.logout}
              </button>
            </div>
          </nav>
        ) : (
          <nav className="nav-links">
            <NavLink to="/login" className="nav-link">Login</NavLink>
            <NavLink to="/register" className="btn btn-primary">Register</NavLink>
          </nav>
        )}
      </header>

      {/* Persistent Global Hands-Free Voice Command Bar (All manual buttons/links remain optional) */}
      {user && (
        <div
          style={{
            background: 'linear-gradient(90deg, #EFF6FF 0%, #F0FDFA 50%, #EFF6FF 100%)',
            borderBottom: '1px solid #BAE6FD',
            padding: '0.55rem 1.75rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.65rem',
            flexWrap: 'wrap',
            fontSize: '0.83rem',
            boxShadow: 'inset 0 -1px 0 rgba(14, 165, 233, 0.08)'
          }}
        >
          <span className="badge badge-teal" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
            <Mic size={13} /> Global Voice Control
          </span>
          <input
            aria-label="Global Hands-Free Voice Command Input"
            className="form-input"
            style={{ flex: 1, minWidth: '240px', padding: '0.3rem 0.65rem', fontSize: '0.82rem', background: '#FFFFFF' }}
            value={voiceCmd}
            onChange={(e) => setVoiceCmd(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                executeGlobalVoiceCommand(voiceCmd);
              }
            }}
            placeholder='Speak or type a command: "Open orders", "औषधे", "रुग्णालये", "Read page", "Pay now", "Marathi", or speak a medicine need...'
          />
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.28rem 0.6rem', fontSize: '0.78rem' }}
            onClick={startGlobalBrowserMic}
            disabled={listeningGlobal}
          >
            <Mic size={13} color="var(--primary)" /> {listeningGlobal ? 'Listening...' : 'Speak'}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            style={{ padding: '0.28rem 0.6rem', fontSize: '0.78rem' }}
            onClick={() => executeGlobalVoiceCommand(voiceCmd)}
          >
            <Send size={13} /> Run
          </button>
          <button
            type="button"
            className="btn btn-outline"
            style={{ padding: '0.28rem 0.6rem', fontSize: '0.78rem' }}
            onClick={() => executeGlobalVoiceCommand('read page')}
          >
            <Volume2 size={13} /> Read Page
          </button>
          <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', cursor: 'pointer', fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={autoExecGlobal}
              onChange={(e) => setAutoExecGlobal(e.target.checked)}
            />
            Hands-Free Auto-Run
          </label>
          {voiceStatus && (
            <span style={{ color: 'var(--primary)', fontWeight: 600 }}>{voiceStatus}</span>
          )}
        </div>
      )}

      <main className="main-container">{children}</main>
    </div>
  );
};
