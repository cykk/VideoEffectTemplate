"use client";

/** 侧栏折叠态：图标左侧为窄条；展开态：左侧为宽条（与参考图一致） */
export function WorkspaceSidebarToggleIcon({ collapsed }: { collapsed: boolean }) {
  const dividerX = collapsed ? 9 : 15;

  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="size-5 shrink-0"
      aria-hidden="true"
    >
      <rect
        x="3"
        y="5"
        width="18"
        height="14"
        rx="2.5"
        stroke="currentColor"
        strokeWidth="1.75"
      />
      <path
        d={`M ${dividerX} 6.25 L ${dividerX} 17.75`}
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}