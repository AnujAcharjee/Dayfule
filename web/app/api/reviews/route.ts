const maxBodyLength = 16_384;
const emailPattern = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

export async function POST(request: Request) {
  const origin = request.headers.get('origin');
  const url = new URL(request.url);
  const host = request.headers.get('host');
  if (origin !== url.origin && (!host || origin !== `${url.protocol}//${host}`)) {
    return Response.json({ error: 'Submit your review from the Dayfule website.' }, { status: 403 });
  }

  if (Number(request.headers.get('content-length')) > maxBodyLength) {
    return Response.json({ error: 'Your review is too long.' }, { status: 413 });
  }

  let data: unknown;
  try {
    const body = await request.text();
    if (body.length > maxBodyLength) {
      return Response.json({ error: 'Your review is too long.' }, { status: 413 });
    }
    data = JSON.parse(body);
  } catch {
    return Response.json({ error: 'Could not read your review.' }, { status: 400 });
  }

  if (!data || typeof data !== 'object' || !('email' in data) || !('message' in data)) {
    return Response.json({ error: 'Enter your email and review.' }, { status: 400 });
  }

  if ('website' in data && data.website) {
    return Response.json({ error: 'Could not submit your review.' }, { status: 400 });
  }

  const email = typeof data.email === 'string' ? data.email.trim() : '';
  const message = typeof data.message === 'string' ? data.message.trim() : '';
  if (email.length > 254 || !emailPattern.test(email) || !message || message.length > 2000) {
    return Response.json({ error: 'Enter a valid email and a review of up to 2,000 characters.' }, { status: 400 });
  }

  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.DAYFULE_REVIEW_FROM;
  const inbox = process.env.DAYFULE_REVIEW_TO?.trim();
  if (!apiKey || !from || !inbox || !emailPattern.test(inbox)) {
    return Response.json({ error: 'Review delivery is currently unavailable.' }, { status: 503 });
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [inbox],
        reply_to: email,
        subject: 'New Dayfule review',
        text: `From: ${email}\n\n${message}`,
      }),
      signal: AbortSignal.timeout(10_000),
    });

    if (response.ok) return Response.json({ sent: true });
    console.error('Dayfule review email failed', response.status);
  } catch {
    console.error('Dayfule review email request failed');
  }

  return Response.json({ error: 'Could not send your review. Please try again.' }, { status: 502 });
}
