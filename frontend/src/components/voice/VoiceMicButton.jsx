import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

function MicIcon() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

/**
 * Reusable browser Web Speech API microphone control with Urdu (ur-PK) /
 * English (en-US) toggle and a clear typing fallback when unsupported.
 * Never records or uploads audio — sends only the final text transcript.
 */
function VoiceMicButton({
  buttonLabel,
  placeholder = 'Or type here…',
  submitLabel,
  busy = false,
  handsFree = false,
  onTranscript,
}) {
  const { isUrdu, t } = useLanguage();
  const isSupported = Boolean(getSpeechRecognitionCtor());
  const [language, setLanguage] = useState(isUrdu ? 'ur-PK' : 'en-US');
  const [listening, setListening] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [showFallback, setShowFallback] = useState(!isSupported);
  const [manualText, setManualText] = useState('');
  const [speechError, setSpeechError] = useState('');
  const recognitionRef = useRef(null);
  const restartTimerRef = useRef(null);
  const latestHeardRef = useRef('');
  const submittedFinalRef = useRef(false);
  const handsFreeRef = useRef(handsFree);
  const busyRef = useRef(busy);
  const languageRef = useRef(language);
  const onTranscriptRef = useRef(onTranscript);

  handsFreeRef.current = handsFree;
  busyRef.current = busy;
  languageRef.current = language;
  onTranscriptRef.current = onTranscript;

  useEffect(() => {
    setLanguage(isUrdu ? 'ur-PK' : 'en-US');
  }, [isUrdu]);

  useEffect(() => {
    return () => {
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore cleanup error
      }
    };
  }, []);

  function startListening() {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setShowFallback(true);
      setSpeechError(t('voiceUnsupported'));
      return;
    }

    setSpeechError('');
    setLiveTranscript('');
    latestHeardRef.current = '';
    submittedFinalRef.current = false;
    try {
      const recognition = new Ctor();
      recognition.lang = languageRef.current;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);
      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
        if (!submittedFinalRef.current && latestHeardRef.current.trim()) {
          submittedFinalRef.current = true;
          const fallbackHeard = latestHeardRef.current.trim();
          setManualText(fallbackHeard);
          onTranscriptRef.current?.({ transcript: fallbackHeard, language: languageRef.current });
        }
        setLiveTranscript('');

        // Keep listening automatically while Hands-Free mode is turned ON
        if (handsFreeRef.current && !busyRef.current) {
          if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
          restartTimerRef.current = setTimeout(() => {
            if (handsFreeRef.current && !busyRef.current && !recognitionRef.current) {
              startListening();
            }
          }, 500);
        }
      };
      recognition.onerror = (event) => {
        setListening(false);
        recognitionRef.current = null;
        setLiveTranscript('');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setSpeechError(t('voiceErrDenied'));
          setShowFallback(true);
        } else if (event.error === 'no-speech') {
          // In Hands-Free mode, silence between commands is normal — quietly keep waiting
          if (!handsFreeRef.current) {
            setSpeechError(t('voiceErrNoSpeech'));
            setShowFallback(true);
          }
        } else if (event.error === 'audio-capture') {
          setSpeechError('No microphone detected on this device. Please type your command below.');
          setShowFallback(true);
        } else if (event.error === 'network') {
          setSpeechError('Browser voice service had a network error. Type your command below instead.');
          setShowFallback(true);
        } else if (event.error !== 'aborted') {
          setSpeechError(t('voiceErrGeneral'));
          setShowFallback(true);
        }
      };
      recognition.onresult = (event) => {
        let combined = '';
        let hasFinal = false;
        for (let i = 0; i < event.results.length; i++) {
          const chunk = event.results[i]?.[0]?.transcript || '';
          combined += chunk;
          if (event.results[i].isFinal) hasFinal = true;
        }
        const trimmed = combined.trim();
        if (trimmed) {
          latestHeardRef.current = trimmed;
          setLiveTranscript(trimmed);
          setManualText(trimmed);
          if (hasFinal && !submittedFinalRef.current) {
            submittedFinalRef.current = true;
            onTranscriptRef.current?.({ transcript: trimmed, language: languageRef.current });
          }
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setShowFallback(true);
      setSpeechError(t('voiceErrStart'));
    }
  }

  function stopListening() {
    if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  }

  // Auto-start/stop mic when Hands-Free mode or busy state toggles
  useEffect(() => {
    if (!isSupported) return undefined;
    if (handsFree && !busy) {
      if (!recognitionRef.current) {
        const timer = setTimeout(() => {
          if (handsFreeRef.current && !busyRef.current && !recognitionRef.current) {
            startListening();
          }
        }, 350);
        return () => clearTimeout(timer);
      }
    } else if (!handsFree && recognitionRef.current) {
      stopListening();
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handsFree, busy, language, isSupported]);

  function handleManualSubmit(e) {
    e.preventDefault();
    const trimmed = manualText.trim();
    if (!trimmed || busy) return;
    setSpeechError('');
    onTranscript?.({ transcript: trimmed, language });
  }

  return (
    <div className="voice-mic-box">
      <div className="voice-mic-box__controls">
        {isSupported ? (
          <button
            type="button"
            disabled={busy}
            onClick={listening ? stopListening : startListening}
            className={`voice-mic-btn ${listening ? 'voice-mic-btn--listening' : 'btn-primary'}`}
          >
            <MicIcon />
            <span>{listening ? t('voiceListening') : buttonLabel || t('voiceSpeak')}</span>
          </button>
        ) : (
          <span className="voice-unsupported-note">
            {t('voiceUnsupported')}
          </span>
        )}

        <div className="segmented-tabs" role="group" aria-label="Voice language">
          <button
            type="button"
            aria-pressed={language === 'en-US'}
            className={`segmented-tab ${language === 'en-US' ? 'segmented-tab--active' : ''}`}
            onClick={() => setLanguage('en-US')}
          >
            English
          </button>
          <button
            type="button"
            aria-pressed={language === 'ur-PK'}
            className={`segmented-tab ${language === 'ur-PK' ? 'segmented-tab--active' : ''}`}
            onClick={() => setLanguage('ur-PK')}
          >
            اردو (Urdu)
          </button>
        </div>

        {isSupported && (
          <button
            type="button"
            className="button--secondary btn-compact"
            onClick={() => setShowFallback((prev) => !prev)}
          >
            {showFallback ? t('voiceHideTyping') : t('voiceTypeInstead')}
          </button>
        )}
      </div>

      {listening && (
        <p role="status" className="cafe-card__meta" style={{ marginTop: '6px', fontWeight: 600 }}>
          {liveTranscript ? `Hearing: “${liveTranscript}”` : 'Listening… speak clearly into your mic.'}
        </p>
      )}

      {speechError && (
        <p role="status" className="form-error" style={{ marginTop: '6px' }}>
          {speechError}
        </p>
      )}

      {showFallback && (
        <form onSubmit={handleManualSubmit} className="voice-fallback-form">
          <input
            type="text"
            maxLength={500}
            placeholder={placeholder}
            aria-label={placeholder}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
          />
          <button type="submit" className="btn-forest" disabled={busy || !manualText.trim()}>
            {busy ? t('voiceReading') : submitLabel || t('voiceUseText')}
          </button>
        </form>
      )}
    </div>
  );
}

export default VoiceMicButton;
