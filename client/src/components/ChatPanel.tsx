import React, { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import { ChatMessage } from '../types';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
  placeholder: string;
  disabled?: boolean;
}

export function ChatPanel({
  messages,
  onSend,
  placeholder,
  disabled = false,
}: ChatPanelProps) {
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed) return;
    onSend(trimmed);
    setText('');
  };

  return (
    <div className="chat-panel">
      <div className="chat-header">Chat &amp; Guesses</div>
      <div className="chat-messages">
        {messages.map((msg) => (
          <div key={msg.id} className={`chat-msg chat-msg-${msg.type}`}>
            {msg.type === 'chat' ? (
              <>
                <span className="chat-author">{msg.playerName}:</span>{' '}
                <span className="chat-text">{msg.text}</span>
              </>
            ) : (
              <span className="chat-text">{msg.text}</span>
            )}
          </div>
        ))}
        <div ref={endRef} />
      </div>

      <form className="chat-input-form" onSubmit={handleSubmit}>
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          disabled={disabled}
          maxLength={120}
          autoComplete="off"
        />
        <button type="submit" disabled={disabled || !text.trim()} aria-label="Send">
          <Send size={16} />
        </button>
      </form>
    </div>
  );
}
