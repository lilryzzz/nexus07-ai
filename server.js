
import express from "express";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;
const MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";

const __dirname = path.dirname(
  fileURLToPath(import.meta.url)
);

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

app.get("/api/status", (req, res) => {
  res.json({
    ok: true,
    configured: Boolean(process.env.GEMINI_API_KEY)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const key = process.env.GEMINI_API_KEY;

    if (!key) {
      return res.status(503).json({
        error: "API Gemini não configurada."
      });
    }

    const {
      messages = [],
      instructions = "",
      memories = []
    } = req.body;

    const contents = messages.slice(-24).map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: String(m.content || "") }]
    }));

    if (!contents.length) {
      return res.status(400).json({
        error: "Envie uma mensagem."
      });
    }

    const knowledge = memories.map(m =>
      `${m.question}: ${m.answer}`
    ).join("\n");

    const system = `
Você é o NEXUS 07, um assistente pessoal de IA.
Converse em português brasileiro.
Siga as instruções e conhecimentos ensinados pelo usuário.

PERSONALIDADE:
${instructions}

MEMÓRIA:
${knowledge}
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${key}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          systemInstruction: {
            parts: [{ text: system }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 1200
          }
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      return res.status(502).json({
        error: data.error?.message || "Erro no Gemini."
      });
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map(p => p.text || "")
      .join("");

    res.json({
      answer: answer || "Não recebi uma resposta."
    });

  } catch (error) {
    res.status(500).json({
      error: "Erro interno ao conectar com a IA."
    });
  }
});

app.listen(PORT, () => {
  console.log(`NEXUS 07 online na porta ${PORT}`);
});
