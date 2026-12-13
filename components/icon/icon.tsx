import type { SVGProps } from 'react';

export const iconNames = [
  'down',
  'pin',
  'whatsapp',
  'instagram',
  'lock',
  'info',
  'check',
  'warning',
  'error',
  'trash',
  'google',
  'left',
  'home',
  'users',
  'roles',
  'history',
  'menu',
  'more-vertical',
  'grip',
  'close',
  'collapse',
  'chevron',
  'profile',
  'sign-out',
  'search',
  'filter',
  'sort',
  'mail',
  'right',
  'visibility-off',
  'catalog',
  'copy',
  'plus',
  'up',
  'edit',
  'category',
  'brand',
  'image',
  'stock',
  'movement',
  'undo',
  'purchase',
  'supplier',
] as const;

/** Line icon in `currentColor`, hidden from assistive technology. */
export function Icon({
  name,
  ...props
}: SVGProps<SVGSVGElement> & {
  name: (typeof iconNames)[number];
}) {
  const paths = {
    home: <path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z" />,
    users: (
      <>
        <circle cx="9" cy="8" r="3" />
        <path d="M2 20v-2a7 7 0 0 1 14 0v2M16 5a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5" />
      </>
    ),
    roles: (
      <path d="m12 3 8 3v5c0 5-4 8-8 11-4-3-8-6-8-11V6zM8.5 12l2.5 2.5 4.5-5" />
    ),
    history: <path d="M4 7V3m0 4h4M4 7a9 9 0 1 1-1 8m9-8v5l4 2" />,
    menu: <path d="M3 6h18M3 12h18M3 18h18" />,
    'more-vertical': (
      <g fill="currentColor" stroke="none">
        <circle cx="12" cy="5" r="1.75" />
        <circle cx="12" cy="12" r="1.75" />
        <circle cx="12" cy="19" r="1.75" />
      </g>
    ),
    grip: (
      <g fill="currentColor" stroke="none">
        <circle cx="9" cy="6" r="1.5" />
        <circle cx="15" cy="6" r="1.5" />
        <circle cx="9" cy="12" r="1.5" />
        <circle cx="15" cy="12" r="1.5" />
        <circle cx="9" cy="18" r="1.5" />
        <circle cx="15" cy="18" r="1.5" />
      </g>
    ),
    close: <path d="m5 5 14 14M19 5 5 19" />,
    collapse: <path d="m14 6-6 6 6 6m5-12-6 6 6 6" />,
    chevron: <path d="m7 10 5 5 5-5" />,
    right: <path d="M4 12h16M13 5l7 7-7 7" />,
    search: (
      <>
        <circle cx="11" cy="11" r="6.5" />
        <path d="m16 16 4.5 4.5" />
      </>
    ),
    filter: <path d="M4 7h10m4 0h2M4 17h2m4 0h10M16 5v4M8 15v4" />,
    sort: <path d="M8 4v16m0 0-3-3m3 3 3-3M16 20V4m0 0-3 3m3-3 3 3" />,
    mail: (
      <>
        <rect x="3" y="5.5" width="18" height="13" rx="1.5" />
        <path d="m3.5 7 8.5 6.5L20.5 7" />
      </>
    ),
    profile: (
      <>
        <circle cx="12" cy="8" r="3.5" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </>
    ),
    'sign-out': <path d="M11 4H4v16h7m-1-8h11m-4-4 4 4-4 4" />,
    left: <path d="M20 12H4M11 5l-7 7 7 7" />,
    google: (
      <path
        stroke="none"
        fill="currentColor"
        d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.61 4.61 0 0 1-2 3.03v2.51h3.24c1.9-1.75 2.98-4.33 2.98-7.37ZM12 22c2.7 0 4.96-.9 6.62-2.4l-3.24-2.51c-.9.6-2.05.96-3.38.96-2.6 0-4.81-1.76-5.6-4.12H3.06v2.59A10 10 0 0 0 12 22ZM6.4 13.93a6 6 0 0 1 0-3.86V7.48H3.06a10 10 0 0 0 0 9.04l3.34-2.59ZM12 5.95c1.47 0 2.79.5 3.82 1.49l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.94 5.48l3.34 2.59A5.99 5.99 0 0 1 12 5.95Z"
      />
    ),
    lock: (
      <>
        <rect x="5" y="10" width="14" height="11" rx="2" />
        <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
      </>
    ),
    info: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5m0-8h.01" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    warning: <path d="m12 3 10 17H2L12 3Zm0 6v4m0 3h.01" />,
    trash: <path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" />,
    'visibility-off': (
      <g transform="translate(0 24) scale(0.025)">
        <path
          fill="currentColor"
          stroke="none"
          d="m644-428-58-58q9-47-27-88t-93-32l-58-58q17-8 34.5-12t37.5-4q75 0 127.5 52.5T660-500q0 20-4 37.5T644-428Zm128 126-58-56q38-29 67.5-63.5T832-500q-50-101-143.5-160.5T480-720q-29 0-57 4t-55 12l-62-62q41-17 84-25.5t90-8.5q151 0 269 83.5T920-500q-23 59-60.5 109.5T772-302Zm20 246L624-222q-35 11-70.5 16.5T480-200q-151 0-269-83.5T40-500q21-53 53-98.5t73-81.5L56-792l56-56 736 736-56 56ZM222-624q-29 26-53 57t-41 67q50 101 143.5 160.5T480-280q20 0 39-2.5t39-5.5l-36-38q-11 3-21 4.5t-21 1.5q-75 0-127.5-52.5T300-500q0-11 1.5-21t4.5-21l-84-82Z"
        />
      </g>
    ),
    error: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.5v5m0 3.5h.01" />
      </>
    ),
    down: <path d="M12 4v16M5 13l7 7 7-7" />,
    up: <path d="M12 20V4M5 11l7-7 7 7" />,
    catalog: (
      <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5zm0 0 9 4.5m0 9v-9m9-4.5L12 12M7.5 5.25l9 4.5" />
    ),
    copy: <path d="M8 8h12v12H8zM4 16V4h12" />,
    plus: <path d="M12 5v14M5 12h14" />,
    category: <path d="M4 5h7v7H4zm9 0h7v7h-7zM4 14h7v6H4zm9 0h7v6h-7z" />,
    brand: <path d="M3 12V4h8l10 10-8 8L3 12Zm5-4h.01" />,
    edit: <path d="m4 20 1-4L16 5l3 3L8 19zM14 7l3 3" />,
    stock: <path d="M9 3.5h6V7H9zM9 5H5v16h14V5h-4M8.5 12h7M8.5 16.5h4.5" />,
    movement: <path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4" />,
    undo: <path d="M8 5 4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11H9" />,
    purchase: (
      <>
        <path d="M3 4h2.5l2 11h10.5L20 7.5H6" />
        <circle cx="9" cy="19" r="1.25" />
        <circle cx="16.5" cy="19" r="1.25" />
      </>
    ),
    supplier: (
      <>
        <path d="M9 17h5.5V6H3v11h2m9.5-7.5H18l3 3.5v4h-1.5" />
        <circle cx="7" cy="17.5" r="2" />
        <circle cx="17.5" cy="17.5" r="2" />
      </>
    ),
    image: (
      <>
        <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
        <circle cx="9" cy="10" r="1.75" />
        <path d="m4 18 5.5-5.5 4 4 2.5-2.5L20 18" />
      </>
    ),
    pin: (
      <>
        <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z" />
        <circle cx="12" cy="10" r="2.5" />
      </>
    ),
    instagram: (
      <>
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r=".8" fill="currentColor" stroke="none" />
      </>
    ),
    whatsapp: (
      <>
        <path d="M21 11.5a9 9 0 0 1-13.4 7.9L3 21l1.6-4.6A9 9 0 1 1 21 11.5Z" />
        <path d="M8.1 7.2c-.4 0-1.2.7-1.2 1.7 0 2.7 4.3 6.9 7.1 6.9 1 0 1.8-.8 1.8-1.2v-1.1l-2.7-1.2-.9 1c-1.3-.6-2.4-1.7-3-3l1-.9L9.1 7.2Z" />
      </>
    ),
  };
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}
