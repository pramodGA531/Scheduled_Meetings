import { useEffect, useRef, useState } from "react";

/**
 * Streams local microphone speech-to-text using the browser's Web Speech API.
 * Emits `{ text, isFinal }` for both interim and finalized utterances while
 * `enabled && isMicOn` are true.
 */
export function useLiveCaptions({
    enabled,
    isMicOn,
    lang = "en-US",
    onTranscript,
}) {
    const SpeechRecognition =
        typeof window !== "undefined"
            ? window.SpeechRecognition || window.webkitSpeechRecognition
            : null;
    const isSupported = Boolean(SpeechRecognition);

    const [error, setError] = useState(null);
    const onTranscriptRef = useRef(onTranscript);
    const recognitionRef = useRef(null);
    const restartTimerRef = useRef(null);
    const shouldRunRef = useRef(false);

    useEffect(() => {
        onTranscriptRef.current = onTranscript;
    }, [onTranscript]);

    useEffect(() => {
        const shouldRun = Boolean(enabled && isMicOn && SpeechRecognition);
        shouldRunRef.current = shouldRun;

        const cleanup = () => {
            if (restartTimerRef.current) {
                clearTimeout(restartTimerRef.current);
                restartTimerRef.current = null;
            }
            if (recognitionRef.current) {
                const rec = recognitionRef.current;
                recognitionRef.current = null;
                rec.onresult = null;
                rec.onerror = null;
                rec.onend = null;
                try {
                    rec.stop();
                } catch {
                    // Ignore stop errors when recognition already ended
                }
            }
        };

        if (!shouldRun) {
            cleanup();
            return cleanup;
        }

        let blockedByPermission = false;
        let consecutiveNetworkErrors = 0;

        const startRecognition = () => {
            if (!shouldRunRef.current || blockedByPermission) return;

            const rec = new SpeechRecognition();
            rec.continuous = true;
            rec.interimResults = true;
            rec.maxAlternatives = 1;
            rec.lang = lang || (typeof navigator !== "undefined" && navigator.language) || "en-US";

            rec.onresult = (event) => {
                consecutiveNetworkErrors = 0;
                let interimText = "";
                let finalText = "";

                for (let i = event.resultIndex; i < event.results.length; i += 1) {
                    const result = event.results[i];
                    const transcript = result[0]?.transcript || "";
                    if (result.isFinal) {
                        finalText += transcript;
                    } else {
                        interimText += transcript;
                    }
                }

                const cleanFinal = finalText.trim();
                const cleanInterim = interimText.trim();

                if (cleanFinal) {
                    onTranscriptRef.current?.({ text: cleanFinal, isFinal: true });
                }
                if (cleanInterim) {
                    onTranscriptRef.current?.({ text: cleanInterim, isFinal: false });
                }
            };

            rec.onerror = (event) => {
                const code = event?.error;
                if (code === "not-allowed" || code === "service-not-allowed") {
                    blockedByPermission = true;
                    setError(code);
                } else if (code === "network") {
                    consecutiveNetworkErrors += 1;
                    if (consecutiveNetworkErrors >= 2) {
                        blockedByPermission = true;
                        setError("network");
                    }
                } else if (code !== "no-speech" && code !== "aborted") {
                    setError(code || "speech-error");
                }
            };

            rec.onend = () => {
                if (recognitionRef.current === rec) {
                    recognitionRef.current = null;
                }
                if (shouldRunRef.current && !blockedByPermission) {
                    restartTimerRef.current = setTimeout(() => {
                        startRecognition();
                    }, 250);
                }
            };

            recognitionRef.current = rec;
            try {
                setError(null);
                rec.start();
            } catch {
                // Browser may throw InvalidStateError if already starting
            }
        };

        startRecognition();
        return cleanup;
    }, [enabled, isMicOn, lang, SpeechRecognition]);

    return { isSupported, error };
}
