import { isUkPath } from '../uk/consent.mjs';
export type AnalyticsEvent =
  | 'site_loaded'
  | 'phone_call_click'
  | 'whatsapp_click'
  | 'test_ride_click'
  | 'test_ride_form_submit'
  | 'primary_cta_click'
  | 'savings_quiz_route_view'
  | 'checkout_started'
  | 'preorder_click'
  | 'preorder_submitted'
  | 'models_shortcut_click'
  | 'uk_page_view'
  | 'uk_primary_cta_click'
  | 'uk_model_interest'
  | 'uk_lead_submit'
  | 'uk_phone_click';

const fallbackPosthogKey = 'phc_AsUGwDMvHs5gKmH5ayPcu2kWPFHRijRJD4fq43CoE56e';
const posthogKey = import.meta.env.VITE_POSTHOG_KEY || fallbackPosthogKey;
const posthogHost = import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com';
const isBrowser = typeof window !== 'undefined';
// These pages contain customer details, order-access tokens or private admin
// records. Do not load analytics/session replay or queue events for them.
const isPrivateSerbianFlow = () => isBrowser && (
  /^\/(?:checkout|payment|admin)(?:\/|$)/.test(window.location.pathname)
  || /^\/povracaj-sredstava\/?$/.test(window.location.pathname)
  || new URLSearchParams(window.location.search).get('admin') === '1'
);
const posthogKeySource = import.meta.env.VITE_POSTHOG_KEY ? 'env' : 'fallback';
type PostHogClient = (typeof import('posthog-js'))['default'];
type QueuedEvent = { eventName: AnalyticsEvent; properties: Record<string, string> };

let posthogClient: PostHogClient | null = null;
let analyticsLoadStarted = false;
const queuedEvents: QueuedEvent[] = [];

type AnalyticsWindow = Window & {
  posthog?: PostHogClient;
  __pogonAnalytics?: {
    packageLoaded: boolean;
    keyPresent: boolean;
    host: string;
    initialized: boolean;
    keySource: 'env' | 'fallback';
    sessionId?: string;
    sessionRecordingStarted?: boolean;
    sessionReplayUrl?: string;
  };
};

const loadAnalyticsPackage = async () => {
  if (!isBrowser || isUkPath(window.location.pathname) || isPrivateSerbianFlow() || analyticsLoadStarted || !posthogKey) return;
  analyticsLoadStarted = true;
  const analyticsWindow = window as AnalyticsWindow;
  try {
    const { default: posthog } = await import('posthog-js');
    posthogClient = posthog;
    analyticsWindow.posthog = posthog;
    analyticsWindow.__pogonAnalytics = {
      packageLoaded: true,
      keyPresent: true,
      keySource: posthogKeySource,
      host: posthogHost,
      initialized: false,
    };

    posthog.init(posthogKey, {
      api_host: posthogHost,
      defaults: '2026-05-30',
      capture_pageview: true,
      person_profiles: 'identified_only',
      disable_session_recording: false,
      session_recording: {
        enabled: true,
        maskAllInputs: true,
      },
      loaded: (posthogInstance) => {
        analyticsWindow.__pogonAnalytics = {
          packageLoaded: true,
          keyPresent: true,
          keySource: posthogKeySource,
          host: posthogHost,
          initialized: true,
          sessionId: posthogInstance.get_session_id(),
          sessionRecordingStarted: posthogInstance.sessionRecordingStarted(),
          sessionReplayUrl: posthogInstance.get_session_replay_url(),
        };
        posthogInstance.startSessionRecording(true);
        queuedEvents.splice(0).forEach(({ eventName, properties }) => posthogInstance.capture(eventName, properties));
        window.setTimeout(() => {
          analyticsWindow.__pogonAnalytics = {
            packageLoaded: true,
            keyPresent: true,
            keySource: posthogKeySource,
            host: posthogHost,
            initialized: true,
            sessionId: posthogInstance.get_session_id(),
            sessionRecordingStarted: posthogInstance.sessionRecordingStarted(),
            sessionReplayUrl: posthogInstance.get_session_replay_url(),
          };
          posthogInstance.capture('session_replay_debug', {
            source: 'posthog_js_init',
            keySource: posthogKeySource,
            sessionRecordingStarted: String(posthogInstance.sessionRecordingStarted()),
            sessionReplayUrl: posthogInstance.get_session_replay_url(),
          });
        }, 1500);
        posthogInstance.capture('site_loaded', {
          source: 'posthog_js_init',
          keySource: posthogKeySource,
        });
      },
    });
  } catch (error) {
    analyticsLoadStarted = false;
    console.warn('[posthog] Analytics package failed to load.', error);
  }
};

export const initAnalytics = () => {
  if (!isBrowser || isUkPath(window.location.pathname) || isPrivateSerbianFlow()) return;

  const analyticsWindow = window as AnalyticsWindow;
  analyticsWindow.__pogonAnalytics = {
    packageLoaded: false,
    keyPresent: Boolean(posthogKey),
    keySource: posthogKeySource,
    host: posthogHost,
    initialized: false,
  };

  if (!posthogKey) {
    console.warn('[posthog] Missing VITE_POSTHOG_KEY. Analytics is disabled for this build.');
    return;
  }

  const startAfterFirstPaint = () => window.setTimeout(() => void loadAnalyticsPackage(), 900);
  if (document.readyState === 'complete') startAfterFirstPaint();
  else window.addEventListener('load', startAfterFirstPaint, { once: true });
};

export const trackEvent = (eventName: AnalyticsEvent, properties: Record<string, string> = {}) => {
  if (isBrowser && (isUkPath(window.location.pathname) || isPrivateSerbianFlow())) return;
  if (!isBrowser || !posthogKey) {
    console.info('[tracking]', eventName, properties);
    return;
  }

  if (posthogClient) {
    posthogClient.capture(eventName, properties);
    return;
  }

  if (queuedEvents.length < 50) queuedEvents.push({ eventName, properties });
};
