'use client';

import { useEffect, useState } from 'react';

import { Checkbox } from '@/components/checkbox/checkbox';
import { SubmitButton } from '@/components/submit-button/submit-button';

export function InviteForm({ token }: { token: string }) {
  const [accepted, setAccepted] = useState(false);
  // The post leaves for Google; Back may restore this page from the cache.
  const [leaving, setLeaving] = useState(false);
  useEffect(() => {
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setLeaving(false);
    };
    window.addEventListener('pageshow', restore);
    return () => window.removeEventListener('pageshow', restore);
  }, []);

  return (
    <form
      className="admin-form"
      method="post"
      action={`/admin/convite/${encodeURIComponent(token)}/iniciar`}
      onSubmit={() => setLeaving(true)}
    >
      <Checkbox
        name="aceite"
        value="on"
        label="Li e aceito os termos de uso"
        checked={accepted}
        onCheckedChange={setAccepted}
      />
      <p className="admin-links">
        <a href="/admin/termos" target="_blank" rel="noopener noreferrer">
          Termos de uso
          <span className="sr-only"> em uma nova aba</span>
        </a>
        {' e '}
        <a href="/admin/privacidade" target="_blank" rel="noopener noreferrer">
          aviso de privacidade
          <span className="sr-only"> em uma nova aba</span>
        </a>
        .
      </p>
      <SubmitButton
        disabled={!accepted}
        busy={leaving}
        loadingLabel="Conectando ao Google…"
      >
        Entrar com Google
      </SubmitButton>
    </form>
  );
}
