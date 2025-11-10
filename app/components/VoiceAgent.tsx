'use client';

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import styles from './VoiceAgent.module.css';
import type { AgentContext, AgentResponse, AgentTranscriptMessage } from '../../lib/agent';
import { generateAgentReply, initialSuggestions, initialContext } from '../../lib/agent';

type CallStatus = 'idle' | 'active' | 'ending';

type RecognitionError = {
  type: string;
  message: string;
};

const makeId = () => `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;

const formatTimestamp = (timestamp: number) =>
  new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit'
  }).format(timestamp);

export default function VoiceAgent() {
  const [callStatus, setCallStatus] = useState<CallStatus>('idle');
  const [messages, setMessages] = useState<AgentTranscriptMessage[]>([]);
  const [agentContext, setAgentContext] = useState<AgentContext>(initialContext);
  const [suggestions, setSuggestions] = useState<string[]>(initialSuggestions);
  const [recognitionAvailable, setRecognitionAvailable] = useState<boolean>(false);
  const [recognizing, setRecognizing] = useState<boolean>(false);
  const [error, setError] = useState<RecognitionError | null>(null);
  const [inputValue, setInputValue] = useState<string>('');

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const contextRef = useRef<AgentContext>(initialContext);
  const messagesRef = useRef<AgentTranscriptMessage[]>([]);
  const callStatusRef = useRef<CallStatus>('idle');

  const safeWindow: Window | null = typeof window === 'undefined' ? null : window;

  const SpeechRecognitionConstructor = useMemo(() => {
    if (!safeWindow) {
      return null;
    }
    return safeWindow.SpeechRecognition || safeWindow.webkitSpeechRecognition || null;
  }, [safeWindow]);

  useEffect(() => {
    synthRef.current = safeWindow?.speechSynthesis ?? null;

    if (synthRef.current) {
      const assignVoice = () => {
        const voices = synthRef.current?.getVoices() ?? [];
        const preferred = voices.find((voice) => voice.lang.toLowerCase().includes('en-in'));
        const fallback = voices.find((voice) => voice.lang.toLowerCase().startsWith('en'));
        voiceRef.current = preferred ?? fallback ?? null;
      };

      assignVoice();
      synthRef.current.addEventListener('voiceschanged', assignVoice);
      return () => {
        synthRef.current?.removeEventListener('voiceschanged', assignVoice);
      };
    }

    return undefined;
  }, [safeWindow]);

  useEffect(() => {
    if (!SpeechRecognitionConstructor) {
      setRecognitionAvailable(false);
      return;
    }
    setRecognitionAvailable(true);
  }, [SpeechRecognitionConstructor]);

  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  useEffect(() => {
    callStatusRef.current = callStatus;
  }, [callStatus]);

  const speak = useCallback((text: string) => {
    if (!synthRef.current) {
      return;
    }
    synthRef.current.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = voiceRef.current?.lang ?? 'en-IN';
    utterance.rate = 0.96;
    utterance.pitch = 1.03;
    if (voiceRef.current) {
      utterance.voice = voiceRef.current;
    }
    synthRef.current.speak(utterance);
  }, []);

  const appendMessage = useCallback((message: AgentTranscriptMessage, speakOut: boolean = false) => {
    setMessages((prev) => {
      const next = [...prev, message];
      messagesRef.current = next;
      return next;
    });
    if (speakOut && message.role === 'agent') {
      speak(message.text);
    }
  }, [speak]);

  const stopRecognition = useCallback(() => {
    recognitionRef.current?.stop();
    recognitionRef.current = null;
    setRecognizing(false);
  }, []);

  const resetConversation = useCallback(() => {
    setMessages(() => {
      messagesRef.current = [];
      return [];
    });
    setSuggestions(initialSuggestions);
    const freshContext: AgentContext = { ...initialContext };
    setAgentContext(freshContext);
    contextRef.current = freshContext;
    setError(null);
  }, []);

  const deliverResponse = useCallback((response: AgentResponse) => {
    contextRef.current = response.context;
    setAgentContext(response.context);
    setSuggestions(response.suggestions);
    appendMessage(
      {
        id: makeId(),
        role: 'agent',
        text: response.reply,
        timestamp: Date.now()
      },
      true
    );
  }, [appendMessage]);

  const handleUserInput = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) {
        return;
      }
      const now = Date.now();
      const userMessage: AgentTranscriptMessage = {
        id: makeId(),
        role: 'user',
        text: trimmed,
        timestamp: now
      };
      appendMessage(userMessage);

      const response = generateAgentReply(trimmed, contextRef.current, messagesRef.current);
      deliverResponse(response);
    },
    [appendMessage, deliverResponse]
  );

  const startRecognition = useCallback(() => {
    if (!SpeechRecognitionConstructor) {
      return;
    }
    const recognition = new SpeechRecognitionConstructor();
    recognition.interimResults = false;
    recognition.continuous = true;
    recognition.lang = 'en-IN';

    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const { results } = event;
      const transcript = results[results.length - 1][0].transcript;
      if (results[results.length - 1].isFinal) {
        handleUserInput(transcript);
      }
    };

    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      setError({ type: event.error, message: event.message ?? 'Microphone error encountered.' });
      setRecognizing(false);
    };

    recognition.onend = () => {
      if (callStatusRef.current === 'active') {
        try {
          recognition.start();
        } catch (err) {
          console.error('Failed to restart recognition', err);
        }
      } else {
        setRecognizing(false);
      }
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setRecognizing(true);
    } catch (err) {
      console.error('Speech recognition failed to start', err);
    }
  }, [SpeechRecognitionConstructor, handleUserInput]);

  const startCall = useCallback(() => {
    resetConversation();
    setCallStatus('active');

    const greeting =
      'Vanakkam! This is Varha, your personal stylist for Indian couture. Tell me what celebration or mood you are dressing for, and I will craft the perfect look.';

    appendMessage(
      {
        id: makeId(),
        role: 'agent',
        text: greeting,
        timestamp: Date.now()
      },
      true
    );

    if (SpeechRecognitionConstructor) {
      startRecognition();
    } else {
      setRecognitionAvailable(false);
    }
  }, [appendMessage, resetConversation, SpeechRecognitionConstructor, startRecognition]);

  const endCall = useCallback(() => {
    if (callStatus === 'idle') {
      return;
    }
    setCallStatus('ending');
    stopRecognition();
    synthRef.current?.cancel();

    appendMessage(
      {
        id: makeId(),
        role: 'agent',
        text: 'It was a pleasure styling with you. I have saved our picks — feel free to call Varha again anytime. Goodbye!',
        timestamp: Date.now()
      },
      false
    );

    setTimeout(() => {
      setCallStatus('idle');
    }, 400);
  }, [appendMessage, callStatus, stopRecognition]);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      synthRef.current?.cancel();
    };
  }, []);

  const handleSubmit = useCallback(
    (event: FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      if (!inputValue.trim()) {
        return;
      }
      handleUserInput(inputValue);
      setInputValue('');
    },
    [handleUserInput, inputValue]
  );

  const quickSuggestionHandler = useCallback(
    (suggestion: string) => {
      handleUserInput(suggestion);
    },
    [handleUserInput]
  );

  const callButtonLabel = callStatus === 'active' ? 'End stylist call' : 'Start voice stylist';

  const statusBadge = (() => {
    if (callStatus === 'active') {
      return 'On-call with Varha stylist';
    }
    if (callStatus === 'ending') {
      return 'Call closing';
    }
    return 'Agent idle';
  })();

  return (
    <section className={styles.panel}>
      <header className={styles.header}>
        <div>
          <p className={styles.badge}>{statusBadge}</p>
          <h2 className={styles.title}>Voice-first personal stylist</h2>
          <p className={styles.subtitle}>
            Speak naturally in English or Hinglish. Varha listens for key details — celebration, silhouette, fabric, even
            your colour aura — then curates outfits from handcrafted collections.
          </p>
        </div>
        <button
          type="button"
          className={callStatus === 'active' ? styles.callButtonActive : styles.callButton}
          onClick={callStatus === 'active' ? endCall : startCall}
        >
          {callButtonLabel}
        </button>
      </header>

      {!recognitionAvailable && (
        <div className={styles.notice}>
          <strong>Microphone not detected.</strong> You can still chat using the text keypad below.
        </div>
      )}

      {error && (
        <div className={styles.error}>
          <strong>Audio hiccup:</strong> {error.message}. You can refresh microphone permissions and resume.
        </div>
      )}

      <div className={styles.console}>
        {messages.length === 0 ? (
          <div className={styles.placeholder}>
            <h3>Ready when you are.</h3>
            <p>
              Tap start to connect with a Varha stylist agent. Mention your ceremony, desired garment, preferred palette or
              budget, and we will guide you through bespoke picks.
            </p>
            <ul>
              <li>“I need a saree for a coastal wedding.”</li>
              <li>“Suggest a pastel lehenga under 40k.”</li>
              <li>“Do you ship to Singapore?”</li>
            </ul>
          </div>
        ) : (
          <ul className={styles.history}>
            {messages.map((message) => (
              <li key={message.id} className={styles[message.role]}>
                <div>
                  <span className={styles.role}>{message.role === 'agent' ? 'Varha' : 'You'}</span>
                  <time dateTime={new Date(message.timestamp).toISOString()}>{formatTimestamp(message.timestamp)}</time>
                </div>
                <p>{message.text}</p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className={styles.toolbox}>
        <div className={styles.indicators}>
          <span className={recognizing ? styles.indicatorActive : styles.indicatorIdle}>
            {recognizing ? 'Listening…' : 'Mic paused'}
          </span>
          <span className={styles.contextSnippet}>
            {agentContext.category
              ? `Focus: ${agentContext.category}`
              : agentContext.event
              ? `Occasion: ${agentContext.event}`
              : 'No preference yet'}
          </span>
        </div>

        <div className={styles.suggestions}>
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              className={styles.suggestion}
              onClick={() => quickSuggestionHandler(suggestion)}
            >
              {suggestion}
            </button>
          ))}
        </div>

        <form className={styles.inputForm} onSubmit={handleSubmit}>
          <input
            type="text"
            placeholder="Type if you prefer – the stylist hears every detail"
            value={inputValue}
            onChange={(event) => setInputValue(event.target.value)}
          />
          <button type="submit">Send</button>
        </form>
      </div>
    </section>
  );
}
