import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

class HapticsService {
  enabled = true;

  private canUse(): boolean {
    return this.enabled && Capacitor.isNativePlatform();
  }

  light(): void {
    if (!this.canUse()) return;
    Haptics.impact({ style: ImpactStyle.Light }).catch(() => {});
  }

  medium(): void {
    if (!this.canUse()) return;
    Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});
  }

  success(): void {
    if (!this.canUse()) return;
    Haptics.notification({ type: NotificationType.Success }).catch(() => {});
  }
}

export const haptics = new HapticsService();
