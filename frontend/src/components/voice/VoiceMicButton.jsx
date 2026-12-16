import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext.jsx';

function getSpeechRecognitionCtor() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const START_TYPING_RE = /\b(start\s+typing|start\s+writing|begin\s+typing|begin\s+writing|likhna\s+shuru\s+karo|type\s+karo)\b/i;
const STOP_WRITING_RE = /\b(stop\s+writing|stop\s+typing|end\s+typing|end\s+writing|likhna\s+band\s+karo|band\s+karo)\b/i;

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
 * English (en-US) toggle, live "start typing" / "stop writing" dictation mode,
 * and a clear typing fallback when unsupported.
 * Never records or uploads audio — sends only the text transcript.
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
  const [dictating, setDictating] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [showFallback, setShowFallback] = useState(!isSupported);
  const [manualText, setManualText] = useState('');
  const [speechError, setSpeechError] = useState('');
  const [statusHint, setStatusHint] = useState('');

  const recognitionRef = useRef(null);
  const restartTimerRef = useRef(null);
  const latestHeardRef = useRef('');
  const submittedFinalRef = useRef(false);
  const dictatingRef = useRef(false);
  const dictationBaseRef = useRef('');
  const processedResultIdxRef = useRef(0);
  const handsFreeRef = useRef(handsFree);
  const busyRef = useRef(busy);
  const languageRef = useRef(language);
  const onTranscriptRef = useRef(onTranscript);
  const inputRef = useRef(null);

  handsFreeRef.current = handsFree;
  busyRef.current = busy;
  languageRef.current = language;
  onTranscriptRef.current = onTranscript;
  dictatingRef.current = dictating;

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

  function startListening(keepDictating = false) {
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
    processedResultIdxRef.current = 0;
    if (!keepDictating) {
      setStatusHint('');
    }

    try {
      const recognition = new Ctor();
      recognition.lang = languageRef.current;
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);

      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;

        if (!dictatingRef.current && !submittedFinalRef.current && latestHeardRef.current.trim()) {
          submittedFinalRef.current = true;
          const fallbackHeard = latestHeardRef.current.trim();
          setManualText(fallbackHeard);
          onTranscriptRef.current?.({ transcript: fallbackHeard, language: languageRef.current });
        }
        setLiveTranscript('');

        // Keep listening automatically while dictating or Hands-Free mode is ON
        if ((dictatingRef.current || handsFreeRef.current) && !busyRef.current) {
          if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
          restartTimerRef.current = setTimeout(() => {
            if ((dictatingRef.current || handsFreeRef.current) && !busyRef.current && !recognitionRef.current) {
              startListening(dictatingRef.current);
            }
          }, 350);
        }
      };

      recognition.onerror = (event) => {
        setListening(false);
        recognitionRef.current = null;
        setLiveTranscript('');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          setDictating(false);
          dictatingRef.current = false;
          setSpeechError(t('voiceErrDenied'));
          setShowFallback(true);
        } else if (event.error === 'no-speech') {
          if (!handsFreeRef.current && !dictatingRef.current) {
            setSpeechError(
              `${t('voiceErrNoSpeech')} Make sure Chrome has microphone access allowed (lock/mic icon in the address bar).`
            );
            setShowFallback(true);
          }
        } else if (event.error === 'audio-capture') {
          setDictating(false);
          dictatingRef.current = false;
          setSpeechError('No microphone detected on this device. Please type your command below.');
          setShowFallback(true);
        } else if (event.error === 'network') {
          setDictating(false);
          dictatingRef.current = false;
          setSpeechError('Browser voice service had a network error. Type your command below instead.');
          setShowFallback(true);
        } else if (event.error !== 'aborted') {
          setSpeechError(t('voiceErrGeneral'));
          setShowFallback(true);
        }
      };

      recognition.onresult = (event) => {
        let interim = '';
        let newlyFinalized = '';

        for (let i = processedResultIdxRef.current; i < event.results.length; i++) {
          const res = event.results[i];
          const chunk = res?.[0]?.transcript || '';
          if (res.isFinal) {
            newlyFinalized += `${chunk} `;
            processedResultIdxRef.current = i + 1;
          } else {
            interim += chunk;
          }
        }

        const latestText = `${newlyFinalized}${interim}`.trim();
        if (!latestText) return;

        latestHeardRef.current = latestText;
        setLiveTranscript(latestText);

        // 1. Detect "stop writing" / "stop typing"
        if (STOP_WRITING_RE.test(latestText)) {
          const beforeStop = latestText.split(STOP_WRITING_RE)[0].trim();
          if (dictatingRef.current && beforeStop) {
            const combined = [dictationBaseRef.current, beforeStop].filter(Boolean).join(' ').trim();
            dictationBaseRef.current = combined;
            setManualText(combined);
          }
          dictatingRef.current = false;
          setDictating(false);
          submittedFinalRef.current = true;
          setStatusHint('Stopped writing. Review your text below or tap Run.');
          try {
            recognition.stop();
          } catch {
            // ignore
          }
          return;
        }

        // 2. Detect "start typing" / "start writing"
        if (START_TYPING_RE.test(latestText)) {
          const afterStart = latestText.replace(START_TYPING_RE, '').trim();
          dictatingRef.current = true;
          setDictating(true);
          setShowFallback(true);
          setStatusHint('Writing live… speak freely and say "stop writing" when done.');
          if (newlyFinalized.trim()) {
            const nextBase = [dictationBaseRef.current, afterStart].filter(Boolean).join(' ').trim();
            dictationBaseRef.current = nextBase;
            setManualText(nextBase);
          } else if (afterStart) {
            setManualText([dictationBaseRef.current, afterStart].filter(Boolean).join(' ').trim());
          }
          setTimeout(() => inputRef.current?.focus(), 40);
          return;
        }

        // 3. If currently in live dictation ("start typing" mode), write directly into the input box
        if (dictatingRef.current) {
          if (newlyFinalized.trim()) {
            const nextBase = [dictationBaseRef.current, newlyFinalized.trim()]
              .filter(Boolean)
              .join(' ')
              .trim();
            dictationBaseRef.current = nextBase;
            setManualText([nextBase, interim.trim()].filter(Boolean).join(' ').trim());
          } else {
            setManualText([dictationBaseRef.current, interim.trim()].filter(Boolean).join(' ').trim());
          }
          return;
        }

        // 4. Normal command mode — execute as soon as a final phrase lands
        setManualText(latestText);
        if (newlyFinalized.trim() && !submittedFinalRef.current) {
          submittedFinalRef.current = true;
          const finalPhrase = newlyFinalized.trim();
          setManualText(finalPhrase);
          onTranscriptRef.current?.({ transcript: finalPhrase, language: languageRef.current });
          if (!handsFreeRef.current) {
            try {
              recognition.stop();
            } catch {
              // ignore
            }
          } else {
            submittedFinalRef.current = false;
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
    dictatingRef.current = false;
    setDictating(false);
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
            startListening(false);
          }
        }, 350);
        return () => clearTimeout(timer);
      }
    } else if (!handsFree && !dictatingRef.current && recognitionRef.current) {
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
    dictationBaseRef.current = '';
    onTranscript?.({ transcript: trimmed, language });
  }

  return (
    <div className="voice-mic-box">
      <div className="voice-mic-box__controls">
        {isSupported ? (
          <button
            type="button"
            disabled={busy}
            onClick={listening ? stopListening : () => startListening(false)}
            className={`voice-mic-btn ${listening ? 'voice-mic-btn--listening' : 'btn-primary'}`}
          >
            <MicIcon />
            <span>
              {dictating
                ? 'Writing… Say "stop writing"'
                : listening
                  ? t('voiceListening')
                  : buttonLabel || t('voiceSpeak')}
            </span>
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
          {liveTranscript
            ? `Hearing: “${liveTranscript}”`
            : dictating
              ? 'Writing mode ON — speak now, or say "stop writing" when done.'
              : 'Listening… say "add dish", "start typing", or speak a full command.'}
        </p>
      )}

      {statusHint && (
        <p role="status" className="form-notice" style={{ marginTop: '6px' }}>
          {statusHint}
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
            ref={inputRef}
            type="text"
            maxLength={500}
            placeholder={placeholder}
            aria-label={placeholder}
            value={manualText}
            onChange={(e) => {
              setManualText(e.target.value);
              dictationBaseRef.current = e.target.value;
            }}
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
