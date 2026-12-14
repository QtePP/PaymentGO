// Place this helper in the ohosTest target of your own test application (API 22+).
// Use a dedicated, stable id on the test button. Return no UI text or accessibility tree.
import { ComponentEventOptions, ComponentEventType, Driver, ON, UIElementInfo, UIEventObserver } from '@kit.TestKit';

export enum ClickObservation {
  Seen = 'OBSERVED',
  Unknown = 'UNVERIFIED'
}

const buttonId: string = 'pg.test.atomic.retry';
const deadlineMs: number = 5000;

/**
 * Register before performing the approved test step. A result concerns the click only.
 * The caller verifies service success and reporting using separate application receipts.
 */
export function observeRetryClick(driver: Driver, testBundle: string): Promise<ClickObservation> {
  return new Promise<ClickObservation>((resolve) => {
    if (testBundle.trim().length === 0) {
      resolve(ClickObservation.Unknown);
      return;
    }
    let finished: boolean = false;
    const timer: number = setTimeout(() => {
      finished = true;
      resolve(ClickObservation.Unknown);
    }, deadlineMs);
    try {
      const observer: UIEventObserver = driver.createUIEventObserver();
      const options: ComponentEventOptions = { timeout: deadlineMs, on: ON.id(buttonId) };
      observer.once('componentEventOccur', ComponentEventType.COMPONENT_CLICKED, options, (event: UIElementInfo) => {
        if (finished) {
          return;
        }
        finished = true;
        clearTimeout(timer);
        const matches: boolean = event.bundleName === testBundle && event.componentId === buttonId &&
          event.componentEventType === ComponentEventType.COMPONENT_CLICKED;
        resolve(matches ? ClickObservation.Seen : ClickObservation.Unknown);
      });
    } catch (error) {
      finished = true;
      clearTimeout(timer);
      resolve(ClickObservation.Unknown);
    }
  });
}
