const LANGUAGES = new Set(['en', 'hi', 'te']);
const MAX_QUESTION_LENGTH = 2000;
const MAX_HISTORY = 8;

module.exports = async function assistant(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Use POST to ask a question.' });
  }

  const { question, language = 'en', history = [] } = req.body || {};
  if (typeof question !== 'string' || !question.trim() || question.length > MAX_QUESTION_LENGTH) {
    return res.status(400).json({ error: 'Enter a question up to 2,000 characters.' });
  }
  if (!LANGUAGES.has(language)) {
    return res.status(400).json({ error: 'Choose English, Hindi, or Telugu.' });
  }
  if (!Array.isArray(history) || history.length > MAX_HISTORY) {
    return res.status(400).json({ error: 'The conversation is too long. Start a new question.' });
  }
  const safeHistory = history.filter((item) =>
    item && ['user', 'assistant'].includes(item.role) &&
    typeof item.text === 'string' && item.text.length <= MAX_QUESTION_LENGTH
  );
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: 'AI help is not configured on this website yet.' });
  }

  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
  const contents = [
    ...safeHistory.map(({ role, text }) => ({
      role: role === 'assistant' ? 'model' : 'user',
      parts: [{ text }]
    })),
    { role: 'user', parts: [{ text: question.trim() }] }
  ];

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(20000),
        body: JSON.stringify({
          systemInstruction: {
            parts: [{
              text: `You are PhysioNiva's general wellness and website-help assistant. Reply in ${language === 'hi' ? 'Hindi' : language === 'te' ? 'Telugu' : 'English'}. Give general educational information, help users navigate the website, and encourage seeing a licensed clinician for personal concerns. Never diagnose, prescribe, promise outcomes, or present yourself as a clinician. For urgent, severe, or emergency symptoms, tell the user to seek local emergency care. Do not request or repeat personal identifiers or patient records. Keep replies concise.`
            }]
          },
          contents,
          generationConfig: { maxOutputTokens: 500, temperature: 0.3 }
        })
      }
    );
    if (!response.ok) {
      console.error('AI provider returned HTTP', response.status);
      return res.status(502).json({ error: 'AI help is temporarily unavailable.' });
    }
    const data = await response.json();
    const answer = data.candidates?.[0]?.content?.parts
      ?.map((part) => part.text || '')
      .join('')
      .trim();
    if (!answer) {
      return res.status(502).json({ error: 'AI help could not produce an answer. Please try again.' });
    }
    return res.status(200).json({ answer });
  } catch (error) {
    console.error('AI assistant request failed.', error.name || 'UnknownError');
    return res.status(502).json({ error: 'AI help is temporarily unavailable.' });
  }
};
