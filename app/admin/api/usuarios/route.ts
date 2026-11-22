import { withRoute, type AuthorizedContext } from '@/lib/auth/io/guard';
import {
  actedUserIds,
  countActiveAdmins,
  listUsers,
  viewerCanChange,
} from '@/lib/users/io/users';
import {
  parseUserListQuery,
  selectUserPage,
  type CardAccess,
  type ListedUser,
} from '@/lib/users/logic/list-query';
import type { UserChange } from '@/lib/users/logic/rules';

export const runtime = 'nodejs';

/** One page of the team. The query travels in the body so search terms stay out of URLs. */
async function readPage(
  ctx: AuthorizedContext,
  request: Request,
): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ message: 'Bad request' }, { status: 400 });
  }
  const [users, activeAdmins, acted] = await Promise.all([
    listUsers(ctx),
    countActiveAdmins(ctx),
    actedUserIds(ctx),
  ]);
  const page = selectUserPage(users, parseUserListQuery(body), (user) =>
    accessFor(ctx.viewer.id, user, activeAdmins, acted),
  );
  return Response.json(page, { headers: { 'Cache-Control': 'no-store' } });
}

function accessFor(
  viewerId: string,
  user: ListedUser,
  activeAdmins: number,
  acted: ReadonlySet<string>,
): CardAccess {
  const actedInAudit = acted.has(user.id);
  const allowed = (change: UserChange) =>
    viewerCanChange(viewerId, user, change, activeAdmins, actedInAudit);
  return {
    canDisable: allowed({ kind: 'disable' }),
    canEnable: allowed({ kind: 'enable' }),
    canRemove: allowed({ kind: 'delete' }),
    canAnonymize: allowed({ kind: 'anonymize' }),
  };
}

export const POST = withRoute(
  { allow: ['active'], adminOnly: true },
  async (ctx, request) => readPage(ctx, request),
);
