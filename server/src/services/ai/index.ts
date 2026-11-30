import { z } from 'zod';
import { env } from '../../config/env.js';
import { AIExtractedIntentSchema } from '../../validators/index.js';
import {
  detectUniversalLanguage,
  extractMultilingualQuantityAndUnit,
  recognizeMedicineFromUniversalInput
} from '../medicines/index.js';

export type AIExtractedIntent = z.infer<typeof AIExtractedIntentSchema>;

const EMERGENCY_RED_FLAGS = [
  'chest pain', 'heart attack', 'unconscious', 'not breathing', 'breathless',
  'severe bleeding', 'stroke', 'seizure', 'suicide', 'poison',
  'छातीत दुखत', 'श्वास', 'सीने में दर्द', 'बेहोश'
];

export function buildLocalizedAssistantResponse(params: {
  intent: string;
  lang: string;
  medicine?: string | null;
  quantity?: number | null;
  unit?: string | null;
  location?: string | null;
  specialty?: string | null;
  bloodGroup?: string | null;
  clarificationPrompt?: string | null;
  emergencyGuidance?: string | null;
}): string {
  if (params.emergencyGuidance) return params.emergencyGuidance;
  if (params.clarificationPrompt) return params.clarificationPrompt;

  const { intent, lang, medicine, quantity, unit, location, specialty, bloodGroup } = params;
  const loc = location || (lang === 'mr' ? 'पुणे' : lang === 'hi' ? 'पुणे' : 'Pune');

  if (intent === 'MEDICINE_REQUEST' || intent === 'MEDICINE_SEARCH') {
    if (lang === 'mr') {
      return `तुमची ${medicine || 'औषध'} (${quantity || 1} ${unit || 'strips'}), ${loc} साठी विनंती तयार आहे. जवळच्या फार्मसीला पाठवण्यासाठी कृपया खाली पुष्टी करा.`;
    }
    if (lang === 'hi') {
      return `आपका ${medicine || 'दवा'} (${quantity || 1} ${unit || 'strips'}), ${loc} के लिए अनुरोध तैयार है। नज़दीकी फ़ार्मेसी को भेजने के लिए कृपया पुष्टि करें।`;
    }
    return `Your request for ${quantity || 1} ${unit || 'strips'} of ${medicine || 'medicine'} near ${loc} is ready. Please confirm below to notify nearby verified pharmacies.`;
  }

  if (intent === 'HOSPITAL_DISCOVERY') {
    if (lang === 'mr') return `${loc} जवळ ${specialty || 'जनरल'} रुग्णालये शोधली आहेत. पाहण्यासाठी कृपया पुष्टी करा.`;
    if (lang === 'hi') return `${loc} के पास ${specialty || 'जनरल'} अस्पताल खोजे गए हैं। देखने के लिए कृपया पुष्टि करें।`;
    return `Found ${specialty || 'General'} hospitals near ${loc}. Please confirm to view matching facilities.`;
  }

  if (intent === 'DOCTOR_DISCOVERY' || intent === 'APPOINTMENT_REQUEST') {
    if (lang === 'mr') return `${loc} मधील नोंदणीकृत ${specialty || ''} डॉक्टर आणि अपॉइंटमेंट पर्याय तयार आहेत. कृपया पुष्टी करा.`;
    if (lang === 'hi') return `${loc} में पंजीकृत ${specialty || ''} डॉक्टर और अपॉइंटमेंट विकल्प तैयार हैं। कृपया पुष्टि करें।`;
    return `Verified ${specialty || ''} doctors and appointment options near ${loc} are ready. Please confirm to open.`;
  }

  if (intent === 'BLOOD_ASSISTANCE') {
    if (lang === 'mr') return `${loc} जवळ अधिकृत रक्तपेढीमध्ये ${bloodGroup || ''} रक्ताची उपलब्धता तपासण्यासाठी कृपया पुष्टी करा.`;
    if (lang === 'hi') return `${loc} के पास अधिकृत ब्लड बैंक में ${bloodGroup || ''} रक्त की उपलब्धता देखने के लिए कृपया पुष्टि करें।`;
    return `Please confirm to check verified blood bank availability for ${bloodGroup || ''} blood near ${loc}.`;
  }

  if (lang === 'mr') return `तुमची आरोग्य विनंती समजली आहे. पुढे जाण्यासाठी कृपया पुष्टी करा.`;
  if (lang === 'hi') return `आपका स्वास्थ्य अनुरोध प्राप्त हुआ। आगे बढ़ने के लिए कृपया पुष्टि करें।`;
  return `Healthcare command recognized. Please review and confirm to proceed.`;
}

export function extractLocation(text: string): string | null {
  const areas = [
    { match: /thergaon|थेरगाव|થેરગાંવ|தேர்கான்|థెర్గావ్/i, label: 'Thergaon, Pune' },
    { match: /wakad|वाकड|વાકડ|வாகட்|వాకడ్/i, label: 'Wakad, Pune' },
    { match: /pimple\s*saudagar|पिंपळे\s*सौदागर/i, label: 'Pimple Saudagar, Pune' },
    { match: /kalewadi|काळेवाडी/i, label: 'Kalewadi, Pune' },
    { match: /hinjewadi|हिंजवडी/i, label: 'Hinjewadi, Pune' },
    { match: /chinchwad|चिंचवड/i, label: 'Chinchwad, Pune' },
    { match: /aundh|औंध/i, label: 'Aundh, Pune' },
    { match: /kothrud|कोथरूड/i, label: 'Kothrud, Pune' },
    { match: /baner|बाणेर/i, label: 'Baner, Pune' },
    { match: /hadapsar|हडपसर/i, label: 'Hadapsar, Pune' },
    { match: /viman\s*nagar|विमान\s*नगर/i, label: 'Viman Nagar, Pune' },
    { match: /kharadi|खराडी/i, label: 'Kharadi, Pune' },
    { match: /shivajinagar|शिवाजीनगर/i, label: 'Shivajinagar, Pune' },
    { match: /pimpri|पिंपरी/i, label: 'Pimpri, Pune' },
    { match: /pune|पुणे/i, label: 'Pune' }
  ];
  for (const a of areas) {
    if (a.match.test(text)) return a.label;
  }

  // Match English prepositions ("near Baner", "in Kothrud", "at Mumbai")
  const preMatch = text.match(/\b(?:near|in|at|around|from)\s+([A-Za-z][A-Za-z\s]{2,25})(?:$|[.,;!?])/i);
  if (preMatch) {
    const loc = preMatch[1].trim();
    return /pune|mumbai|delhi|bangalore|nagpur|nashik/i.test(loc) ? loc : `${loc}, Pune`;
  }

  // Match Marathi/Hindi postpositions ("Thergaon मध्ये", "Wakad के पास", "Baner madhe", "Kothrud javal")
  const postMatch = text.match(/([A-Za-z\u0900-\u097F]{3,25})\s+(?:madhe|javal|paas|ke\s+paas|मध्ये|जवळ|के\s+पास|में)/i);
  if (postMatch) {
    return `${postMatch[1].trim()}, Pune`;
  }

  return null;
}

interface LlmHint {
  intent?: string;
  medicineName?: string | null;
  quantity?: number | null;
  unit?: string | null;
  location?: string | null;
  deliveryPreference?: 'DELIVERY' | 'PICKUP' | 'EITHER';
  specialty?: string | null;
  bloodGroup?: string | null;
}

async function queryLlmForEntityHint(transcript: string): Promise<LlmHint | null> {
  if (!env.AI_API_KEY || env.NODE_ENV === 'test') return null;

  const isGroq = env.AI_PROVIDER.toUpperCase() === 'GROQ' || env.AI_API_KEY.startsWith('gsk_');
  const endpoint = isGroq
    ? 'https://api.groq.com/openai/v1/chat/completions'
    : 'https://api.openai.com/v1/chat/completions';

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2800);
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.AI_API_KEY}`
      },
      body: JSON.stringify({
        model: env.AI_MODEL || (isGroq ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini'),
        temperature: 0,
        response_format: { type: 'json_object' },
        messages: [
          {
            role: 'system',
            content:
              'You are a multilingual Indian healthcare entity extractor. Given user text in any Indian language or English, return ONLY valid JSON with keys: {"intent": "MEDICINE_REQUEST"|"HOSPITAL_DISCOVERY"|"DOCTOR_DISCOVERY"|"APPOINTMENT_REQUEST"|"BLOOD_ASSISTANCE"|"ORDER_TRACKING"|"PHARMACY_DISCOVERY", "medicineName": string|null (standardized English/Latin brand or generic name if a medicine is mentioned, e.g. "Dolo 650", "Paracetamol", "Augmentin 625", "Pan 40", "Azithromycin"), "quantity": number|null, "unit": "strips"|"bottles"|"tubes"|"packs"|"inhalers"|null, "location": string|null, "deliveryPreference": "DELIVERY"|"PICKUP"|"EITHER", "specialty": string|null, "bloodGroup": string|null}. Never invent quantities or locations if not stated.'
          },
          { role: 'user', content: transcript }
        ]
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const content = data.choices?.[0]?.message?.content;
      if (content) {
        return JSON.parse(content) as LlmHint;
      }
    }
  } catch {
    // Graceful fallback to deterministic multilingual pipeline
  }
  return null;
}

export async function parseHealthcareIntent(transcript: string, languageHint = 'auto'): Promise<AIExtractedIntent> {
  const cleanText = transcript.trim();
  const detectedLang = detectUniversalLanguage(cleanText, languageHint);
  const lang = detectedLang.code;
  const lower = cleanText.toLowerCase();

  const hasEmergency = EMERGENCY_RED_FLAGS.some((flag) => lower.includes(flag));
  if (hasEmergency || /\b(ambulance|emergency|108|urgent help)\b/i.test(lower)) {
    const location = extractLocation(cleanText);
    const emergencyGuidance =
      lang === 'mr'
        ? 'आणीबाणीची लक्षणे आढळली: कृपया तात्काळ १०८ किंवा ११२ वर कॉल करा किंवा जवळच्या २४ तास आपत्कालीन रुग्णालयात जा. आरोग्यवाणी वैद्यकीय निदान करत नाही.'
        : lang === 'hi'
          ? 'आपातकालीन लक्षण पहचाने गए: कृपया तुरंत 108 या 112 पर कॉल करें या नज़दीकी 24x7 आपातकालीन अस्पताल जाएं। आरोग्यवाणी चिकित्सा निदान नहीं करता है।'
          : 'EMERGENCY RED FLAG DETECTED: Please call 108 / 112 immediately or proceed to the nearest 24x7 Emergency Hospital listed below. ArogyaVaani does not provide medical diagnosis.';

    return AIExtractedIntentSchema.parse({
      intent: 'EMERGENCY_NAVIGATION' as const,
      medicine: null,
      quantity: null,
      unit: null,
      location,
      deliveryPreference: 'EITHER' as const,
      specialty: 'Emergency',
      bloodGroup: null,
      bloodComponent: null,
      urgency: 'CRITICAL_EMERGENCY' as const,
      language: lang,
      detectedLanguageName: detectedLang.name,
      missingFields: [],
      clarificationPrompt: null,
      assistantResponse: emergencyGuidance,
      emergencyRedFlag: true,
      emergencyGuidance,
      requiresConfirmation: true as const
    });
  }

  // Run deterministic location/quantity extraction and optional Groq/OpenAI LLM hint in parallel
  const [llmHint, deterministicLoc, deterministicQtyUnit] = await Promise.all([
    queryLlmForEntityHint(cleanText),
    Promise.resolve(extractLocation(cleanText)),
    Promise.resolve(extractMultilingualQuantityAndUnit(cleanText))
  ]);

  const location = deterministicLoc || llmHint?.location || null;
  const quantity = deterministicQtyUnit.quantity ?? llmHint?.quantity ?? null;

  let deliveryPreference: 'DELIVERY' | 'PICKUP' | 'EITHER' = llmHint?.deliveryPreference || 'EITHER';
  if (/\b(delivery|deliver|home|घरपोच|डिलीवरी)\b/i.test(lower)) deliveryPreference = 'DELIVERY';
  if (/\b(pickup|pick up|collect|दुकान|पिकअप)\b/i.test(lower)) deliveryPreference = 'PICKUP';

  const bloodGroupMatch = cleanText.match(/\b(A\+|A-|B\+|B-|AB\+|AB-|O\+|O-)\b/i);
  if (bloodGroupMatch || /\b(blood|plasma|platelets|रक्त|प्लेटलेट)\b/i.test(lower) || llmHint?.intent === 'BLOOD_ASSISTANCE') {
    const bg = bloodGroupMatch ? bloodGroupMatch[1].toUpperCase() : llmHint?.bloodGroup || null;
    const missing: string[] = [];
    if (!bg) missing.push('bloodGroup');
    if (!location) missing.push('location');
    const clarificationPrompt =
      missing.length > 0
        ? lang === 'mr'
          ? `कृपया अधिकृत रक्तपेढी शोधासाठी ${missing.join(' आणि ')} नमूद करा.`
          : lang === 'hi'
            ? `कृपया अधिकृत ब्लड बैंक खोज के लिए ${missing.join(' और ')} बताएं।`
            : `Please confirm required ${missing.join(' and ')} for verified blood bank discovery.`
        : null;
    return AIExtractedIntentSchema.parse({
      intent: 'BLOOD_ASSISTANCE',
      medicine: null,
      quantity: quantity || 1,
      unit: 'units',
      location,
      deliveryPreference: 'EITHER',
      bloodGroup: bg,
      bloodComponent: /platelet/i.test(lower) ? 'PLATELETS' : /plasma/i.test(lower) ? 'PLASMA' : 'PRBC',
      urgency: 'URGENT',
      language: lang,
      detectedLanguageName: detectedLang.name,
      missingFields: missing,
      clarificationPrompt,
      assistantResponse: buildLocalizedAssistantResponse({
        intent: 'BLOOD_ASSISTANCE',
        lang,
        location,
        bloodGroup: bg,
        clarificationPrompt
      }),
      emergencyRedFlag: false,
      requiresConfirmation: true
    });
  }

  if (/\b(hospital|clinic|दवाखाना|रुग्णालय|अस्पताल)\b/i.test(lower) || llmHint?.intent === 'HOSPITAL_DISCOVERY') {
    const specialty =
      llmHint?.specialty ||
      (/cardio|heart/i.test(lower)
        ? 'Cardiology'
        : /child|pediatric/i.test(lower)
          ? 'Pediatrics'
          : /ortho|bone/i.test(lower)
            ? 'Orthopedics'
            : 'General Medicine');
    return AIExtractedIntentSchema.parse({
      intent: 'HOSPITAL_DISCOVERY',
      medicine: null,
      quantity: null,
      unit: null,
      location: location || 'Pune',
      deliveryPreference: 'EITHER',
      specialty,
      language: lang,
      detectedLanguageName: detectedLang.name,
      missingFields: [],
      clarificationPrompt: null,
      assistantResponse: buildLocalizedAssistantResponse({
        intent: 'HOSPITAL_DISCOVERY',
        lang,
        location: location || 'Pune',
        specialty
      }),
      emergencyRedFlag: false,
      requiresConfirmation: true
    });
  }

  if (
    /\b(doctor|specialist|appointment|consultation|teleconsultation|डॉक्टर|भेट)\b/i.test(lower) ||
    llmHint?.intent === 'DOCTOR_DISCOVERY' ||
    llmHint?.intent === 'APPOINTMENT_REQUEST'
  ) {
    const isAppointment = /\b(appointment|book|schedule|भेट|अपॉइंटमेंट)\b/i.test(lower) || llmHint?.intent === 'APPOINTMENT_REQUEST';
    const intent = isAppointment ? 'APPOINTMENT_REQUEST' : 'DOCTOR_DISCOVERY';
    const specialty =
      llmHint?.specialty ||
      (/cardio|heart/i.test(lower)
        ? 'Cardiology'
        : /child|pediatric/i.test(lower)
          ? 'Pediatrics'
          : /gynec/i.test(lower)
            ? 'Gynecology'
            : 'General Medicine');
    return AIExtractedIntentSchema.parse({
      intent,
      medicine: null,
      quantity: null,
      unit: null,
      location: location || 'Pune',
      deliveryPreference: 'EITHER',
      specialty,
      language: lang,
      detectedLanguageName: detectedLang.name,
      missingFields: [],
      clarificationPrompt: null,
      assistantResponse: buildLocalizedAssistantResponse({
        intent,
        lang,
        location: location || 'Pune',
        specialty
      }),
      emergencyRedFlag: false,
      requiresConfirmation: true
    });
  }

  if (/\b(track|order status|where is my order|ऑर्डर)\b/i.test(lower) || llmHint?.intent === 'ORDER_TRACKING') {
    return AIExtractedIntentSchema.parse({
      intent: 'ORDER_TRACKING',
      medicine: null,
      quantity: null,
      unit: null,
      location,
      deliveryPreference: 'EITHER',
      language: lang,
      detectedLanguageName: detectedLang.name,
      missingFields: [],
      clarificationPrompt: null,
      assistantResponse: buildLocalizedAssistantResponse({ intent: 'ORDER_TRACKING', lang, location }),
      emergencyRedFlag: false,
      requiresConfirmation: true
    });
  }

  // Database-Driven Universal Multilingual Medicine Recognition Pipeline (validated against actual DB/CSV records)
  const recognition = await recognizeMedicineFromUniversalInput(cleanText, languageHint, llmHint?.medicineName);
  const matched = recognition.matchedMedicine;
  const finalQty = recognition.quantity ?? quantity;
  const finalUnit = recognition.unit || llmHint?.unit || 'strips';

  if ((/\b(pharmacy|chemist|medical store|मेडिकल)\b/i.test(lower) || llmHint?.intent === 'PHARMACY_DISCOVERY') && !matched) {
    return AIExtractedIntentSchema.parse({
      intent: 'PHARMACY_DISCOVERY',
      medicine: null,
      quantity: null,
      unit: null,
      location: location || 'Thergaon, Pune',
      deliveryPreference,
      language: lang,
      detectedLanguageName: detectedLang.name,
      missingFields: [],
      clarificationPrompt: null,
      assistantResponse: buildLocalizedAssistantResponse({
        intent: 'PHARMACY_DISCOVERY',
        lang,
        location: location || 'Thergaon, Pune'
      }),
      emergencyRedFlag: false,
      requiresConfirmation: true
    });
  }

  const missingFields: string[] = [];
  if (!matched) missingFields.push('medicine');
  if (!finalQty) missingFields.push('quantity');
  if (!location) missingFields.push('location');

  let clarificationPrompt: string | null = recognition.warningMessage;
  if (!clarificationPrompt && missingFields.length > 0) {
    if (lang === 'mr') {
      clarificationPrompt = `कृपया पुष्टी करण्यापूर्वी खालील माहिती तपासा किंवा भरा: ${missingFields.join(', ')}.`;
    } else if (lang === 'hi') {
      clarificationPrompt = `कृपया पुष्टि करने से पहले निम्नलिखित जानकारी प्रदान करें: ${missingFields.join(', ')}.`;
    } else {
      clarificationPrompt = `Please specify or confirm the missing details before submitting: ${missingFields.join(', ')}.`;
    }
  }

  return AIExtractedIntentSchema.parse({
    intent: 'MEDICINE_REQUEST',
    medicine: matched ? matched.name : null,
    matchedMedicineId: matched ? matched.id : null,
    activeIngredient: matched ? matched.generic_name : null,
    strength: matched ? matched.strength : recognition.requestedStrength,
    dosageForm: matched ? matched.dosage_form : recognition.requestedForm,
    requiresPrescription: matched ? matched.requires_prescription : false,
    matchConfidence: recognition.confidence,
    matchStatus: recognition.matchStatus,
    candidates: recognition.candidates,
    sameIngredientAlternatives: recognition.sameIngredientAlternatives,
    pharmacyStock: recognition.pharmacyStock,
    quantity: finalQty,
    unit: finalUnit,
    location,
    deliveryPreference,
    language: lang,
    detectedLanguageName: recognition.detectedLanguage.name,
    missingFields,
    clarificationPrompt,
    assistantResponse: buildLocalizedAssistantResponse({
      intent: 'MEDICINE_REQUEST',
      lang,
      medicine: matched ? matched.name : null,
      quantity: finalQty,
      unit: finalUnit,
      location,
      clarificationPrompt
    }),
    emergencyRedFlag: false,
    requiresConfirmation: true
  });
}
