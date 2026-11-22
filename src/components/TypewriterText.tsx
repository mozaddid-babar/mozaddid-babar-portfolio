import React, { useState, useEffect, useRef } from 'react';

export const TypewriterText: React.FC<{ text: string; delay?: number; className?: string; replayOnClick?: boolean }> = ({ text, delay = 0, className, replayOnClick = false }) => {
  // Browsers block sound until the visitor clicks or presses a key, so a click replays the typing with sound
  const [replayCount, setReplayCount] = useState(0);
  const [displayedText, setDisplayedText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [completed, setCompleted] = useState(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const clickBufferRef = useRef<AudioBuffer | null>(null);
  const missedSoundRef = useRef(false);

  const prepareAudio = () => {
    if (!audioCtxRef.current) {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContext) audioCtxRef.current = new AudioContext();
    }
    const context = audioCtxRef.current;
    return context;
  };

  const restartTyping = () => {
    missedSoundRef.current = false;
    setDisplayedText('');
    setCompleted(false);
    setReplayCount(count => count + 1);
  };

  useEffect(() => {
    const unlockAudio = async (event: Event) => {
      if (!event.isTrusted) return;
      try {
        const context = prepareAudio();
        if (context && context.state !== 'running') await context.resume();
        if (context?.state === 'running' && missedSoundRef.current) restartTyping();
      } catch {
        // Keep the visual animation available if audio cannot start.
      }
    };
    window.addEventListener('click', unlockAudio);
    window.addEventListener('keydown', unlockAudio);
    return () => {
      window.removeEventListener('click', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  useEffect(() => () => {
    if (audioCtxRef.current && audioCtxRef.current.state !== 'closed') {
      void audioCtxRef.current.close().catch(() => {});
    }
    audioCtxRef.current = null;
    clickBufferRef.current = null;
  }, []);

  useEffect(() => {
    // Initialize audio context only when typing starts to increase chances of it being allowed
    let i = 0;
    let typingInterval: NodeJS.Timeout;
    let startTimeout: NodeJS.Timeout;

    const playClick = () => {
      try {
        const context = audioCtxRef.current;
        if (context?.state !== 'running') {
          missedSoundRef.current = true;
          return;
        }

        if (!clickBufferRef.current) {
          const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * 0.045), context.sampleRate);
          const samples = buffer.getChannelData(0);
          for (let index = 0; index < samples.length; index++) {
            samples[index] = (Math.random() * 2 - 1) * Math.exp(-9 * index / samples.length);
          }
          clickBufferRef.current = buffer;
        }

        const click = context.createBufferSource();
        const filter = context.createBiquadFilter();
        const gain = context.createGain();
        click.buffer = clickBufferRef.current;
        click.playbackRate.value = 0.92 + Math.random() * 0.16;
        filter.type = 'bandpass';
        filter.frequency.value = 1600;
        filter.Q.value = 0.65;
        gain.gain.value = 0.28;
        click.connect(filter).connect(gain).connect(context.destination);
        click.start();
      } catch (e) {
        // Ignore autoplay or audio errors
      }
    };

    const startTyping = () => {
      try {
        const context = prepareAudio();
        if (context?.state === 'suspended') void context.resume().catch(() => {});
      } catch {
        // Browsers can restrict audio until the visitor interacts.
      }
      setIsTyping(true);
      typingInterval = setInterval(() => {
        i++;
        setDisplayedText(text.substring(0, i));
        playClick();

        if (i >= text.length) {
          clearInterval(typingInterval);
          setIsTyping(false);
          setCompleted(true);
        }
      }, 70); // 70ms per character is a good typing speed
    };

    startTimeout = setTimeout(startTyping, replayCount > 0 ? 0 : delay);

    return () => {
      clearTimeout(startTimeout);
      clearInterval(typingInterval);
    };
  }, [text, delay, replayCount]);

  const handleReplay = () => {
    if (!replayOnClick) return;
    try {
      const context = prepareAudio();
      if (context && context.state !== 'running') void context.resume().catch(() => {});
    } catch {
      // Typing can still replay if audio is unavailable.
    }
    restartTyping();
  };

  return (
    <span
      className={`inline-flex items-center ${replayOnClick ? 'cursor-pointer' : ''} ${className || ''}`}
      onClick={handleReplay}
      role={replayOnClick ? 'button' : undefined}
      tabIndex={replayOnClick ? 0 : undefined}
      aria-label={replayOnClick ? 'Replay typing sound' : undefined}
      onKeyDown={replayOnClick ? event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          handleReplay();
        }
      } : undefined}
      title={replayOnClick ? 'Click to replay' : undefined}
    >
      <span>{displayedText}</span>
      <span
        className={`inline-block w-[0.08em] h-[0.9em] ml-1 bg-current transition-opacity ${completed ? 'animate-hard-blink' : ''}`}
        style={{ opacity: (isTyping || completed) ? 1 : 0 }}
      />
    </span>
  );
};
