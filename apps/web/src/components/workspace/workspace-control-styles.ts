/**
 * 工作台表单控件的共享样式（Cinema Dark）。
 * 规格取自 zeovid `media-generation-interface.tsx`，保证各工具面板控件观感一致。
 */

export const workspaceControlStyles = {
  /** 字段标题 */
  label: "text-base font-semibold text-neutral-50",

  /** Select 触发器 */
  selectTrigger:
    "h-12 data-[size=default]:h-12 w-full cursor-pointer rounded-2xl border-neutral-700 bg-elevated text-base text-neutral-50 transition-colors hover:border-indigo-500 focus-visible:border-neutral-700 focus-visible:outline-none focus-visible:ring-0 data-[state=open]:border-indigo-500 dark:bg-elevated dark:hover:bg-elevated",

  /** Select 下拉面板（配合 position="popper" sideOffset={4}） */
  selectContent:
    "m-2 max-h-[500px] overflow-y-auto rounded-2xl border border-white/5 bg-slate-950/95 text-neutral-50 shadow-2xl backdrop-blur-xl",

  /** Select 选项 */
  selectItem: "my-1 cursor-pointer rounded-xl py-3 focus:bg-indigo-950/20 focus:text-indigo-300",

  /** 主提示词 Textarea */
  textarea:
    "h-[160px] resize-none overflow-y-auto rounded-2xl border-2 border-studio-border bg-elevated dark:bg-elevated pr-3.5 text-base text-neutral-100 placeholder:text-neutral-500 focus-visible:border-indigo-500 focus-visible:outline-none focus-visible:ring-0",

  /** 上传区（虚线框）基础样式 */
  uploadZone:
    "flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border-2 border-dashed bg-elevated p-6 text-center transition-all",

  /** 上传区：可交互态边框 */
  uploadZoneIdle: "border-neutral-700 hover:border-indigo-500",

  /** 上传区：拖拽悬停态 */
  uploadZoneActive: "border-indigo-400 bg-indigo-950/30",

  /** 上传区：禁用态 */
  uploadZoneDisabled: "pointer-events-none border-neutral-800 opacity-70",
} as const;
