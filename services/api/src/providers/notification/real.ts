/**
 * REAL notification providers - actual HTTPS calls to Resend and Twilio.
 */
import { config } from "../../config.js";
import { logger } from "../../logger.js";
import type { NotificationProvider } from "../../services/notification.service.js";

export class ResendEmailProvider implements NotificationProvider {
  async send(_recipientId: string, event: string, payload: Record<string, unknown>) {
    const key = config.providers.resendApiKey;
    const from = config.providers.fromEmail;
    if (!key || !from) {
      return { ok: false, error: "Resend API key or FROM_EMAIL is not configured" };
    }
    const to = String(payload.to || "");
    if (!to) return { ok: false, error: "No recipient email address" };

    const subject = `Saathi alert: ${String(event).replace(/_/g, " ")}`;
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        text: String(payload.message || ""),
        html: `<div style="font-family:Arial;padding:20px">
          <h2 style="color:#0f766e">Saathi Alert</h2>
          <p><strong>Event:</strong> ${String(event).replace(/_/g, " ")}</p>
          <p>${String(payload.message || "")}</p>
          <p><a href="${String(payload.dashboardUrl || "#")}">Open caregiver dashboard</a></p>
          <hr/><p style="color:#777;font-size:12px">
          This is an operational alert, not a medical diagnosis. Saathi does not contact emergency services.
          </p></div>`,
      }),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      logger.error({ status: response.status, detail }, "Resend email failed");
      return { ok: false, error: `Email delivery failed (${response.status})` };
    }
    const data = (await response.json()) as { id?: string };
    return { ok: true, messageId: data.id };
  }
}

export class TwilioSMSProvider implements NotificationProvider {
  async send(_recipientId: string, event: string, payload: Record<string, unknown>) {
    const { twilioAccountSid, twilioAuthToken, twilioFromNumber } = config.providers;
    if (!twilioAccountSid || !twilioAuthToken || !twilioFromNumber) {
      return { ok: false, error: "Twilio credentials are not configured" };
    }
    const to = String(payload.to || "");
    if (!to) return { ok: false, error: "No recipient phone number" };

    const body = new URLSearchParams({
      To: to,
      From: twilioFromNumber,
      Body: `Saathi alert: ${String(event).replace(/_/g, " ")}. ${String(payload.message || "")}`,
    });
    const auth = Buffer.from(`${twilioAccountSid}:${twilioAuthToken}`).toString("base64");
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body,
      }
    );
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      logger.error({ status: response.status, detail }, "Twilio SMS failed");
      return { ok: false, error: `SMS delivery failed (${response.status})` };
    }
    const data = (await response.json()) as { sid?: string };
    return { ok: true, messageId: data.sid };
  }
}

export async function placeTwilioVoiceCall(
  toPhone: string,
  _spokenMessage: string
): Promise<{ ok: boolean; callSid?: string; status?: string; error?: string }> {
  const { twilioAccountSid, twilioAuthToken } = config.providers;
  if (!twilioAccountSid || !twilioAuthToken) {
    return {
      ok: false,
      error: "Twilio Account SID or Auth Token is not configured in backend/.env.",
    };
  }

  const voiceUrl = process.env.TWILIO_VOICE_URL || "http://demo.twilio.com/docs/voice.xml";
  const params: Record<string, string> = {
    To: toPhone,
    Url: voiceUrl,
  };
  if (process.env.TWILIO_STATUS_CALLBACK_URL) {
    params.StatusCallback = process.env.TWILIO_STATUS_CALLBACK_URL;
  }

  const body = new URLSearchParams(params);
  const auth = Buffer.from(`${twilioAccountSid}:${twilioAuthToken}`).toString("base64");

  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Calls.json`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body,
    }
  );
  if (!response.ok) {
    const raw = await response.text().catch(() => "");
    let parsed: { code?: number; message?: string; more_info?: string } = {};
    try {
      parsed = JSON.parse(raw);
    } catch {
      // non-JSON response
    }
    logger.error(
      {
        status: response.status,
        code: parsed.code,
        message: parsed.message || raw,
        moreInfo: parsed.more_info,
      },
      "Twilio voice call failed"
    );
    return {
      ok: false,
      error: parsed.message
        ? `Twilio error ${parsed.code ?? response.status}: ${parsed.message}`
        : `Twilio call failed (${response.status})`,
    };
  }
  const data = (await response.json()) as { sid?: string; status?: string };
  return { ok: true, callSid: data.sid, status: data.status };
}

export async function getTwilioCallStatus(
  callSid: string
): Promise<{ ok: boolean; status?: string; error?: string }> {
  const { twilioAccountSid, twilioAuthToken } = config.providers;
  if (!twilioAccountSid || !twilioAuthToken) {
    return { ok: false, error: "Twilio credentials not configured." };
  }
  const auth = Buffer.from(`${twilioAccountSid}:${twilioAuthToken}`).toString("base64");
  const response = await fetch(
    `https://api.twilio.com/2010-04-01/Accounts/${twilioAccountSid}/Calls/${encodeURIComponent(callSid)}.json`,
    {
      headers: { Authorization: `Basic ${auth}` },
    }
  );
  if (!response.ok) {
    return { ok: false, error: `Could not fetch call status (${response.status})` };
  }
  const data = (await response.json()) as { status?: string };
  return { ok: true, status: data.status };
}
