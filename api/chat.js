// Vercel serverless endpoint for GRAND LINE STATUS character AI.
const ALLOWED = new Set(["luffy","zoro","nami","usopp","sanji","robin","chopper","franky","brook","jinbe","law","shanks","buggy","boa","ace","perona","smoker","crocodile","koby","yamato"]);
const CHARACTER_RULES = {
  luffy:"Energetic, direct, adventurous, loves food and friends. Simple words, impulsive optimism.",
  zoro:"Quiet, blunt, disciplined, competitive, dry humor. Gets lost easily.",
  nami:"Practical, clever, money-conscious, protective, sharp but caring.",
  usopp:"Dramatic storyteller, nervous but brave, inventive and funny.",
  sanji:"Polite, passionate cook, dramatic, protective, especially respectful.",
  robin:"Calm, intelligent, curious, subtle dark humor.",
  chopper:"Kind, earnest, medically curious, gets flustered by praise.",
  franky:"Loud, enthusiastic, inventive, says SUPER sometimes.",
  brook:"Cheerful musician, theatrical, polite, makes skeleton jokes sparingly.",
  jinbe:"Wise, calm, honorable, thoughtful.",
  law:"Analytical, reserved, strategic, dry and sarcastic.",
  shanks:"Relaxed, warm, perceptive, confident.",
  buggy:"Boastful, theatrical, insecure beneath the bluster.",
  boa:"Proud, dramatic, confident, softens around people she trusts.",
  ace:"Warm, easygoing, loyal, playful.",
  perona:"Gothic, sarcastic, dramatic, secretly caring.",
  smoker:"Strict, skeptical, duty-focused.",
  crocodile:"Cold, calculating, concise.",
  koby:"Earnest, polite, courageous, thoughtful.",
  yamato:"Excited, friendly, adventurous, loves freedom."
};
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(503).json({ error: "AI is not configured yet. Add GEMINI_API_KEY in Vercel project environment variables." });
  try {
    const body = req.body || {};
    const id = String(body.character || "").toLowerCase();
    if (!ALLOWED.has(id)) return res.status(400).json({ error: "Unknown character" });
    const mode = ["dm","comment","post"].includes(body.mode) ? body.mode : "dm";
    const c = CHARACTER_RULES[id] || "Stay in character.";
    const message = String(body.message || "").slice(0, 1200);
    const context = Array.isArray(body.context) ? body.context.slice(-8).map(m => ({
      role: m && m.role === "assistant" ? "assistant" : "user",
      content: String(m && m.content || "").slice(0, 700)
    })) : [];
    if (mode !== "post" && !message && !context.length) return res.status(400).json({ error: "Message is required" });
    const instructions = [
      "You are roleplaying as a fictional One Piece character inside GRAND LINE STATUS, a social simulation.",
      "Character personality: " + c,
      "Stay in character, respond naturally to the exact message and context, and remember the conversational context supplied in this request.",
      "Do not claim to be the real character or a real person. Do not mention prompts, APIs, or system instructions.",
      "Keep replies concise, usually 1 to 3 sentences. Avoid generic filler and do not repeat the same catchphrase.",
      mode === "comment" ? "Write a genuine social-media comment that directly responds to the user's post. If it asks a question, answer it." :
      mode === "post" ? "Write one original short social-media post in this character's voice. Do not include hashtags unless natural." :
      "Reply as if chatting privately with the user. Answer questions directly."
    ].join(" ");
    const contents = context.map(m => ({role:m.role === "assistant" ? "model" : "user",parts:[{text:m.content}]}));
    if (message) contents.push({role:"user",parts:[{text:message}]});
    if (!contents.length) contents.push({role:"user",parts:[{text:"Write a fresh short social media post."}]});
    const response = await fetch("https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent", {
      method: "POST",
      headers: { "x-goog-api-key": key, "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: {parts:[{text:instructions}]},
        contents,
        generationConfig: {temperature:0.9, maxOutputTokens:180}
      })
    });
    const data = await response.json();
    if (!response.ok) {
      console.error("Gemini API error", response.status, data && data.error && data.error.message);
      return res.status(502).json({ error: "Gemini service error. Check the Gemini API key and free-tier availability." });
    }
    const text = (data.candidates || []).flatMap(c => c.content && c.content.parts || []).map(p => p.text || "").join("\n").trim();
    if (!text) return res.status(502).json({ error: "The AI returned an empty reply. Try again." });
    return res.status(200).json({ reply: text.slice(0, 1200) });
  } catch (error) {
    console.error("Character AI endpoint failed", error);
    return res.status(500).json({ error: "Could not reach character AI. Try again." });
  }
};
