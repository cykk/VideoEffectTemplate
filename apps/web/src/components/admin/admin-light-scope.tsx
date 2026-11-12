"use client";

import { useEffect } from "react";

/**
 * 后台管理面板保持浅色：
 * 根布局默认给 body 挂载深色作用域 `workspace-theme`，这里在 admin 内移除，离开时恢复。
 * 首屏由 admin 布局里的内联脚本先行移除，避免深色闪烁。
 */
export function AdminLightScope() {
  useEffect(() => {
    const body = document.body;
    body.classList.remove("workspace-theme");
    // 内联脚本可能已先移除，因此离开 admin 时无条件恢复（站点其余部分均为深色）
    return () => {
      body.classList.add("workspace-theme");
    };
  }, []);

  return null;
}
