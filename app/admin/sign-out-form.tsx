import { SubmitButton } from '@/components/submit-button/submit-button';

import { signOut } from './actions';

export function SignOutForm() {
  return (
    <form action={signOut}>
      <SubmitButton variant="outline" loadingLabel="Saindo…">
        Sair
      </SubmitButton>
    </form>
  );
}
