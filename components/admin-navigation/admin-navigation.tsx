'use client';

import { Collapsible } from '@base-ui/react/collapsible';
import { Dialog } from '@base-ui/react/dialog';
import { Popover } from '@base-ui/react/popover';
import { Tooltip } from '@base-ui/react/tooltip';
import Image from 'next/image';
import Link from 'next/link';
import {
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';

import { adminActionFont } from '@/app/fonts';
import { Avatar } from '@/components/avatar/avatar';
import { Icon } from '@/components/icon/icon';
import { IconButton } from '@/components/icon-button/icon-button';
import type { AdminArea } from '@/lib/permissions/logic/areas';

import styles from './admin-navigation.module.css';

type Destination = {
  href: string;
  label: string;
  icon: ComponentProps<typeof Icon>['name'];
};

const home: Destination = { href: '/admin', label: 'Início', icon: 'home' };

/** Destinations in collapsible groups, each shown to whoever may open it. */
const groups = [
  {
    key: 'catalog',
    label: 'Catálogo',
    area: 'catalog',
    links: [
      { href: '/admin/catalogo', label: 'Produtos', icon: 'catalog' },
      {
        href: '/admin/catalogo/categorias',
        label: 'Categorias',
        icon: 'category',
      },
      { href: '/admin/catalogo/marcas', label: 'Marcas', icon: 'brand' },
    ],
  },
  {
    key: 'inventory',
    label: 'Estoque',
    area: 'inventory',
    links: [
      { href: '/admin/estoque', label: 'Saldos', icon: 'stock' },
      {
        href: '/admin/estoque/movimentos',
        label: 'Movimentos',
        icon: 'movement',
      },
    ],
  },
  {
    key: 'admin',
    label: 'Administração',
    area: 'admin',
    links: [
      { href: '/admin/usuarios', label: 'Usuários', icon: 'users' },
      { href: '/admin/papeis', label: 'Papéis', icon: 'roles' },
      { href: '/admin/auditoria', label: 'Auditoria', icon: 'history' },
    ],
  },
] as const satisfies readonly {
  key: string;
  label: string;
  area: AdminArea;
  links: readonly Destination[];
}[];

/** The destination whose address is the longest prefix of the page. */
function currentHref(
  pathname: string,
  hrefs: readonly string[],
): string | undefined {
  return hrefs
    .filter((href) => pathname === href || pathname.startsWith(href + '/'))
    .sort((a, b) => b.length - a.length)[0];
}

type Props = {
  pathname: string;
  access: 'administrator' | 'staff' | 'pending' | 'terms';
  /** The areas the person may open. Each shows its group of links. */
  areas?: readonly AdminArea[];
  name: string | null;
  /** Same-origin avatar route. Omitted when the person has no photo. */
  photoSrc?: string | null;
  collapsed: boolean;
  onToggle: () => void;
  signOutAction: (formData: FormData) => void | Promise<void>;
  children: ReactNode;
};

function Links({
  pathname,
  areas = [],
  compact,
  onSelect,
}: {
  pathname: string;
  areas?: Props['areas'];
  compact?: boolean;
  onSelect?: () => void;
}) {
  const shown = groups.filter(({ area }) => areas.includes(area));
  const current = currentHref(pathname, [
    home.href,
    ...shown.flatMap((group) => group.links.map((link) => link.href)),
  ]);
  const link = ({ href, label, icon }: Destination) => (
    <Link
      key={href}
      href={href}
      onNavigate={onSelect}
      onClick={pathname === href ? onSelect : undefined}
      className={styles.destination}
      aria-current={current === href ? 'page' : undefined}
      title={compact ? label : undefined}
    >
      <Icon name={icon} />
      <span className={compact ? 'sr-only' : undefined}>{label}</span>
    </Link>
  );
  return (
    <>
      {link(home)}
      {shown.map((group) =>
        compact ? (
          <div key={group.key} className={styles.compactGroup}>
            {group.links.map(link)}
          </div>
        ) : (
          <Collapsible.Root
            key={group.key}
            defaultOpen
            className={styles.group}
          >
            <Collapsible.Trigger className={styles.groupTrigger}>
              {group.label}
              <Icon name="chevron" className={styles.groupChevron} />
            </Collapsible.Trigger>
            <Collapsible.Panel className={styles.groupPanel}>
              {group.links.map(link)}
            </Collapsible.Panel>
          </Collapsible.Root>
        ),
      )}
    </>
  );
}

function MobileDrawer({ pathname, areas }: Pick<Props, 'pathname' | 'areas'>) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 700px)');
    function closeOnDesktop(event: MediaQueryListEvent) {
      if (event.matches) setOpen(false);
    }
    wide.addEventListener('change', closeOnDesktop);
    return () => wide.removeEventListener('change', closeOnDesktop);
  }, []);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger
        render={
          <IconButton
            className={styles.mobileTrigger}
            aria-label="Menu"
            size="small"
            icon={<Icon name="menu" />}
          />
        }
      />
      <Dialog.Portal>
        <Dialog.Backdrop className={styles.backdrop} />
        <Dialog.Popup className={styles.drawer}>
          <div className={styles.drawerHeader}>
            <Dialog.Title className={styles.drawerTitle}>Menu</Dialog.Title>
            <Dialog.Close
              render={
                <IconButton
                  aria-label="Fechar menu"
                  size="small"
                  icon={<Icon name="close" />}
                />
              }
            />
          </div>
          <nav aria-label="Administração">
            <Links
              pathname={pathname}
              areas={areas}
              onSelect={() => setOpen(false)}
            />
          </nav>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

const accessLabels = {
  administrator: 'Administrador',
  staff: 'Funcionário',
  pending: 'Cadastro pendente',
  terms: 'Termos desatualizados',
};

export function AdminNavigation({
  pathname,
  access,
  areas,
  name,
  photoSrc = null,
  collapsed,
  onToggle,
  signOutAction,
  children,
}: Props) {
  const linksId = useId();
  const sidebarRef = useRef<HTMLElement>(null);
  const showNav = access !== 'terms';
  const toggleLabel = collapsed
    ? 'Expandir menu lateral'
    : 'Recolher menu lateral';
  const accountLabel = name ?? 'Minha conta';
  return (
    <div
      className={styles.shell}
      data-sidebar={
        showNav ? (collapsed ? 'collapsed' : 'expanded') : undefined
      }
    >
      <header className={styles.header}>
        {showNav && (
          <MobileDrawer
            key={`drawer:${pathname}`}
            pathname={pathname}
            areas={areas}
          />
        )}
        <Link
          className={styles.brand}
          href={showNav ? '/admin' : '/admin/termos/aceitar'}
          aria-label="Nardini Select Admin"
        >
          <Image
            src="/images/admin-signature.png"
            alt=""
            width={1200}
            height={301}
            sizes="(max-width: 699px) 139px, 199px"
            preload
          />
        </Link>
        <Popover.Root key={`account:${pathname}`}>
          <Popover.Trigger className={styles.account}>
            <span className="sr-only">Conta de {accountLabel} </span>
            <Avatar name={name} src={photoSrc} announceInitials />
            <span className={styles.identity}>
              <strong>{accountLabel}</strong>
              <small>{accessLabels[access]}</small>
            </span>
            <Icon className={styles.accountChevron} name="chevron" />
          </Popover.Trigger>
          <Popover.Portal>
            <Popover.Positioner
              align="end"
              sideOffset={8}
              collisionPadding={12}
              className={styles.positioner}
            >
              <Popover.Popup
                className={`${styles.accountPopup} ${adminActionFont.variable}`}
              >
                <Popover.Title className={styles.accountTitle}>
                  {accountLabel}
                </Popover.Title>
                <small className={styles.accountRole}>
                  {accessLabels[access]}
                </small>
                <div>
                  {showNav && (
                    <Popover.Close
                      className={styles.accountAction}
                      nativeButton={false}
                      render={<Link href="/admin/perfil" />}
                      aria-current={
                        pathname === '/admin/perfil' ? 'page' : undefined
                      }
                    >
                      <Icon name="profile" />
                      Perfil
                    </Popover.Close>
                  )}
                  <form action={signOutAction}>
                    <button className={styles.accountAction} type="submit">
                      <Icon name="sign-out" />
                      Sair
                    </button>
                  </form>
                </div>
              </Popover.Popup>
            </Popover.Positioner>
          </Popover.Portal>
        </Popover.Root>
      </header>
      {showNav && (
        <nav
          ref={sidebarRef}
          className={styles.sidebar}
          aria-label="Administração"
        >
          <div className={styles.sideHeading}>
            {!collapsed && <span>Área interna</span>}
            <Tooltip.Root>
              <Tooltip.Trigger
                render={
                  <IconButton
                    className={styles.toggle}
                    icon={<Icon name="collapse" />}
                    aria-label={toggleLabel}
                    aria-expanded={!collapsed}
                    aria-controls={linksId}
                    onClick={onToggle}
                  />
                }
              />
              <Tooltip.Portal container={sidebarRef}>
                <Tooltip.Positioner
                  side="right"
                  sideOffset={8}
                  className={styles.positioner}
                >
                  <Tooltip.Popup
                    role="tooltip"
                    className={styles.toggleTooltip}
                  >
                    {toggleLabel}
                  </Tooltip.Popup>
                </Tooltip.Positioner>
              </Tooltip.Portal>
            </Tooltip.Root>
          </div>
          <div id={linksId}>
            <Links pathname={pathname} areas={areas} compact={collapsed} />
          </div>
        </nav>
      )}
      <div className={styles.content}>{children}</div>
    </div>
  );
}
