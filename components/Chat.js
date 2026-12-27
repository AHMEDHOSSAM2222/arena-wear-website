'use client'

import { useState } from 'react'
import { CloseIcon } from './Icons.js'

// The WhatsApp button in the corner, with its note until it is closed.
export default function Chat({ href, text, name, close }) {
  const [note, setNote] = useState(true)
  return (
    <div className="chat">
      {note && (
        <div className="chat-note">
          <button type="button" aria-label={close} onClick={() => setNote(false)}><CloseIcon width={10} height={10} /></button>
          <a href={href} target="_blank" rel="noopener noreferrer">{text}</a>
        </div>
      )}
      <a className="chat-button" href={href} target="_blank" rel="noopener noreferrer" aria-label={name}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" d="m3.6 20.4 1.2-4.3a8.7 8.7 0 1 1 3.3 3.2z" /><path fill="currentColor" d="M9.1 7.7c.2-.5.4-.5.7-.5h.6c.2 0 .4 0 .6.5l.7 1.6c.1.2 0 .4-.1.6l-.6.7c.7 1.3 1.7 2.3 3 2.9l.7-.7c.2-.2.4-.2.6-.1l1.7.8c.2.1.3.3.3.5 0 .7-.4 1.5-1.3 1.7-1.1.4-2.9-.2-4.8-1.9-1.8-1.7-2.6-3.6-2.4-4.6 0-.6.2-1.1.3-1.5z" /></svg>
      </a>
    </div>
  )
}
