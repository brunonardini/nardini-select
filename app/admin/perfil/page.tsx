import { FormPage } from '@/components/form-page/form-page';
import { requirePage } from '@/lib/auth/io/guard';
import { getUser, hasStoredGooglePhoto } from '@/lib/users/io/users';

import { saveProfile } from './actions';
import { ProfileForm } from './profile-form';

export default async function ProfilePage() {
  const ctx = await requirePage({ allow: ['pending', 'active'] });
  const user = await getUser(ctx, ctx.viewer.id);
  if (!user) return null;

  return (
    <FormPage
      backHref="/admin"
      backLabel="Início"
      title="Perfil"
      lede="Escolha como seu nome e sua foto aparecem no Admin."
    >
      <ProfileForm
        action={saveProfile}
        userId={user.id}
        displayName={user.displayName ?? ''}
        email={user.email}
        photoSource={user.photoSource}
        hasGooglePhoto={hasStoredGooglePhoto(user.photoUrl)}
      />
    </FormPage>
  );
}
