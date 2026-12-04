import { whatsAppClickToChatUrl } from "@/lib/utils";

/**
 * Modular notification providers.
 * Free path: in-app (DB) + WhatsApp click-to-chat links.
 * Paid SMS / WhatsApp Business API can plug in later without rebuilding the app.
 */

export interface NotificationPayload {
  phone?: string | null;
  title: string;
  body: string;
}

export interface NotificationProvider {
  name: string;
  send(payload: NotificationPayload): Promise<{ ok: boolean; detail?: string }>;
}

/** Always-on free channel — persistence is handled by DB RPCs. */
export class InAppProvider implements NotificationProvider {
  name = "in_app";
  async send() {
    return { ok: true, detail: "Persisted via create_notification RPC" };
  }
}

/** Free bridge: opens WhatsApp with a prefilled message (manual send). */
export class WhatsAppClickToChatProvider implements NotificationProvider {
  name = "whatsapp_click_to_chat";

  buildUrl(payload: NotificationPayload) {
    if (!payload.phone) return null;
    return whatsAppClickToChatUrl(
      payload.phone,
      `${payload.title}\n\n${payload.body}`
    );
  }

  async send(payload: NotificationPayload) {
    const url = this.buildUrl(payload);
    if (!url) return { ok: false, detail: "Missing phone number" };
    return { ok: true, detail: url };
  }
}

/** Paid stub — wire Twilio / Fast2SMS later. */
export class SmsProvider implements NotificationProvider {
  name = "sms";
  async send() {
    return {
      ok: false,
      detail:
        "SMS provider not configured. Add Fast2SMS/Twilio credentials to enable automated SMS.",
    };
  }
}

/** Paid stub — wire Meta Cloud API / Twilio WhatsApp later. */
export class WhatsAppApiProvider implements NotificationProvider {
  name = "whatsapp_api";
  async send() {
    return {
      ok: false,
      detail:
        "WhatsApp Business API not configured. Automated WhatsApp requires a paid Meta/Twilio integration.",
    };
  }
}

export const notificationRegistry = {
  inApp: new InAppProvider(),
  whatsAppLink: new WhatsAppClickToChatProvider(),
  sms: new SmsProvider(),
  whatsAppApi: new WhatsAppApiProvider(),
};

export function buildWhatsAppShareLink(phone: string, title: string, body: string) {
  return notificationRegistry.whatsAppLink.buildUrl({ phone, title, body });
}
