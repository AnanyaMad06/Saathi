/**
 * End-to-end API smoke test. Requires the API server to be running.
 * Usage: node test/integration.mjs   (set API_BASE if not localhost:3001)
 */
const BASE = process.env.API_BASE || "http://localhost:3001/api/v1";
let pass = 0;
let fail = 0;

async function req(method, path, body, token) {
  const headers = { "Content-Type": "application/json" };
  if (token) headers.Authorization = `Bearer ${token}`;
  let response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (e) {
    return { status: 0, body: { error: { message: String(e) } } };
  }
  const data = await response.json().catch(() => ({}));
  return { status: response.status, body: data };
}

function check(name, cond, detail) {
  if (cond) {
    console.log(`PASS: ${name}`);
    pass++;
  } else {
    console.log(`FAIL: ${name}`, JSON.stringify(detail));
    fail++;
  }
}

async function main() {
  let r = await req("GET", "/health");
  check("health 200", r.status === 200, r);

  r = await req("POST", "/auth/login", {
    email: "meera@example.com",
    password: "Saathi@123",
  });
  check("patient login", r.status === 200, r);
  const patientToken = r.body?.tokens?.accessToken;
  const patientId = r.body?.user?.id;

  r = await req("POST", "/auth/login", {
    email: "caregiver@example.com",
    password: "Saathi@123",
  });
  check("caregiver login", r.status === 200, r);
  const caregiverToken = r.body?.tokens?.accessToken;
  const caregiverId = r.body?.user?.id;

  r = await req("GET", "/escalations");
  check("unauthenticated request rejected", r.status === 401, r);

  r = await req("GET", "/patients", undefined, patientToken);
  check("patient cannot list patients", r.status === 403, r);

  r = await req("GET", "/patients", undefined, caregiverToken);
  check("caregiver lists patients", r.status === 200 && r.body.patients.length >= 1, r);

  r = await req("POST", "/checkins", { patientId, language: "en" }, patientToken);
  check("create check-in", r.status === 201, r);
  const sessionId = r.body?.session?.id;

  r = await req(
    "POST",
    "/voice/respond",
    { sessionId, transcript: "I have chest pain and need help", language: "en" },
    patientToken
  );
  check("voice respond", r.status === 200, r);
  check("signals extracted", Array.isArray(r.body.signals) && r.body.signals.length > 0, r);
  check("escalation created", Boolean(r.body.escalation), r);

  r = await req("GET", "/escalations", undefined, caregiverToken);
  check("caregiver sees escalation", r.status === 200 && r.body.escalations.length >= 1, r);
  const escalation = r.body.escalations[0];

  r = await req(
    "POST",
    `/escalations/${escalation.id}/acknowledge`,
    { caregiverId, followUpNotes: "Calling now" },
    caregiverToken
  );
  check("caregiver acknowledges", r.status === 200 && r.body.escalation.status === "ACKNOWLEDGED", r);

  r = await req(
    "POST",
    "/location",
    {
      patientId,
      latitude: 19.076,
      longitude: 72.8777,
      accuracy: 10,
      simulated: true,
    },
    patientToken
  );
  check("upload location", r.status === 201, r);

  r = await req("GET", `/patients/${patientId}/location`, undefined, caregiverToken);
  check("caregiver reads authorized location", r.status === 200 && r.body.location?.simulated === true, r);

  const scenarios = [
    "routine_checkin",
    "patient_reports_discomfort",
    "patient_requests_help",
    "missed_checkin",
    "caregiver_acknowledges",
    "location_denied",
    "voice_unavailable",
    "notification_failure",
    "emergency_sandbox",
  ];
  for (const scenario of scenarios) {
    r = await req("POST", "/demo/scenario", { scenario, patientId }, caregiverToken);
    check(`demo scenario ${scenario}`, r.status === 200, r);
  }

  r = await req(
    "POST",
    `/patients/${patientId}/schedules`,
    { frequencyMinutes: 60, timeZone: "Asia/Kolkata", enabled: true },
    patientToken
  );
  check("create schedule", r.status === 201, r);

  // New: caregiver phone (enables real SMS when Twilio is configured)
  r = await req("PATCH", "/auth/me", { phone: "+911234567890" }, caregiverToken);
  check("caregiver phone saved", r.status === 200 && r.body.user.phone === "+911234567890", r);

  // New: provider introspection (real keys present => real names, else labelled demo)
  r = await req("GET", "/voice/providers", undefined, patientToken);
  check("voice providers reported", r.status === 200 && Boolean(r.body.providers?.llm), r);

  // New: SOS creates a persisted notification for the caregiver
  r = await req("POST", "/demo/scenario", { scenario: "patient_requests_help", patientId }, patientToken);
  check("SOS scenario", r.status === 200, r);
  r = await req("GET", "/notifications", undefined, caregiverToken);
  check("escalation notification recorded", r.status === 200 && r.body.notifications.length >= 1, r);

  console.log(`\nTOTAL: ${pass} passed, ${fail} failed`);
  if (fail > 0) process.exit(1);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
