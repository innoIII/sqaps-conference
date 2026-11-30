"use client";

import { ImportSettings } from "./ImportSettings";
import { SessionVisibilitySettings } from "./SessionVisibilitySettings";
import { LogoSettings } from "./LogoSettings";
import { DisplaySettings } from "./DisplaySettings";
import { TextsSettings } from "./TextsSettings";
import { ContentArchiveSettings } from "./ContentArchiveSettings";

/**
 * Admin tab «الإعدادات العامة»: what visitors see, so the same system can run
 * another conference while the previous one's data stays (hidden, not deleted).
 */
export function GeneralSettingsAdmin() {
  return (
    <div className="space-y-5">
      <ImportSettings />
      <SessionVisibilitySettings />
      <LogoSettings />
      <DisplaySettings />
      <TextsSettings />
      <ContentArchiveSettings />
    </div>
  );
}
