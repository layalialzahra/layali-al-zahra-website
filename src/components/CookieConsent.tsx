import React, { useState, useEffect } from 'react';

  export default function CookieConsent() {
    const [visible, setVisible] = useState(false);

    useEffect(() => {
      let accepted = null; try { accepted = localStorage.getItem('layali-cookie-preferences-v2'); } catch {}
      if (!accepted) setVisible(true);
      const reopen = () => setVisible(true); window.addEventListener('layali-cookie-settings', reopen); return () => window.removeEventListener('layali-cookie-settings', reopen);
    }, []);

    const save = (choice: string) => {
      try { localStorage.setItem('layali-cookie-preferences-v2', choice); } catch {}
      setVisible(false);
      window.dispatchEvent(new Event('layali-consent-change'));
    };

    if (!visible) return null;

    return (
      <div
        role="dialog"
        aria-label="Cookie consent"
        style={{
          position: 'fixed',
          bottom: 0,
          left: 0,
          right: 0,
          zIndex: 9997,
          background: 'rgba(74, 6, 28, 0.97)',
          color: 'white',
          padding: '16px 24px',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          boxShadow: '0 -4px 24px rgba(0,0,0,0.4)',
          borderTop: '1px solid rgba(244,63,94,0.3)',
        }}
      >
        <p style={{ margin: 0, fontSize: '14px', lineHeight: '1.6', maxWidth: '780px', color: '#fce7f3' }}>
          We use optional analytics and advertising cookies to measure visits and enquiries. You can accept or reject optional cookies.{' '}
          <a
            href="/privacy-policy"
            style={{ color: '#fbbf24', textDecoration: 'underline', fontWeight: 600 }}
          >
            Learn more
          </a>
        </p>
        <button
          onClick={() => save('accepted')}
          style={{
            background: '#f43f5e',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            padding: '10px 28px',
            fontSize: '14px',
            fontWeight: 700,
            cursor: 'pointer',
            flexShrink: 0,
            whiteSpace: 'nowrap',
            letterSpacing: '0.02em',
          }}
        >
          Accept optional cookies
        </button>
        <button onClick={() => save('rejected')} style={{ background: 'transparent', color: 'white', border: '1px solid white', borderRadius: '6px', padding: '10px 24px', cursor: 'pointer' }}>Reject optional cookies</button>
      </div>
    );
  }
  