import { useEffect, useRef, useState } from 'react';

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
  buttonLabel = 'Speak',
  placeholder = 'Or type here…',
  submitLabel = 'Use text',
  busy = false,
  onTranscript,
}) {
  const isSupported = Boolean(getSpeechRecognitionCtor());
  const [language, setLanguage] = useState('en-US');
  const [listening, setListening] = useState(false);
  const [showFallback, setShowFallback] = useState(!isSupported);
  const [manualText, setManualText] = useState('');
  const [speechError, setSpeechError] = useState('');
  const recognitionRef = useRef(null);

  useEffect(() => {
    return () => {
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
      setSpeechError('Voice input is not supported in this browser. Type your message below.');
      return;
    }

    setSpeechError('');
    try {
      const recognition = new Ctor();
      recognition.lang = language;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => setListening(true);
      recognition.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognition.onerror = (event) => {
        setListening(false);
        recognitionRef.current = null;
        if (event.error === 'not-allowed') {
          setSpeechError('Microphone permission denied. You can type below instead.');
          setShowFallback(true);
        } else if (event.error === 'no-speech') {
          setSpeechError('No speech heard. Tap again or type below.');
        } else {
          setSpeechError('Could not hear clearly. Try again or type below.');
          setShowFallback(true);
        }
      };
      recognition.onresult = (event) => {
        const transcript = event.results?.[0]?.[0]?.transcript?.trim();
        if (transcript) {
          setManualText(transcript);
          onTranscript?.({ transcript, language });
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setListening(false);
      setShowFallback(true);
      setSpeechError('Could not start microphone. Type below instead.');
    }
  }

  function stopListening() {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  }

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
            <span>{listening ? 'Listening… Tap to stop' : buttonLabel}</span>
          </button>
        ) : (
          <span className="voice-unsupported-note">
            Voice mic not supported in this browser — type below instead:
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
            {showFallback ? 'Hide typing' : 'Type instead'}
          </button>
        )}
      </div>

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
            {busy ? 'Reading…' : submitLabel}
          </button>
        </form>
      )}
    </div>
  );
}

export default VoiceMicButton;
