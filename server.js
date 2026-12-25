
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

// Configurações
app.use(express.json({ limit: "1mb" }));

// Entrega os arquivos do aplicativo
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.get("/icon.svg", (req, res) => {
  res.sendFile(path.join(__dirname, "icon.svg"));
});

app.get("/manifest.webmanifest", (req, res) => {
  res.sendFile(path.join(__dirname, "manifest.webmanifest"));
});

app.get("/sw.js", (req, res) => {
  res.sendFile(path.join(__dirname, "sw.js"));
});

// Verifica o servidor
app.get("/api/status", (req, res) => {
  res.json({
    ok: true,
    configured: Boolean(process.env.GEMINI_API_KEY)
  });
});

// Comunicação com a inteligência artificial
app.post("/api/chat", async (req, res) => {
  try {
    const key = process.env.GEMINI_API_KEY;

    if (!key) {
      return res.status(503).json({
        error: "API Gemini não configurada no servidor."
      });
    }

    const {
      messages = [],
      instructions = "",
      memories = []
    } = req.body || {};

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({
        error: "Envie uma mensagem."
      });
    }

    const contents = messages.slice(-24).map(m => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{
        text: String(m.content || "")
      }]
    }));

    const knowledge = Array.isArray(memories)
      ? memories.map(m =>
          `${m.question || ""}: ${m.answer || ""}`
        ).join("\n")
      : "";

    const system = `
Você é o NEXUS 07, um assistente pessoal de inteligência artificial.

Converse em português brasileiro.
Seja inteligente, prestativo e natural.
Siga as instruções e os conhecimentos ensinados pelo usuário.

PERSONALIDADE:
${String(instructions)}

MEMÓRIA:
${knowledge}
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": key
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
      console.error("Erro Gemini:", data.error);

      return res.status(502).json({
        error: data.error?.message || "Erro ao consultar o Gemini."
      });
    }

    const answer = data.candidates?.[0]?.content?.parts
      ?.map(p => p.text || "")
      .join("");

    if (!answer) {
      return res.status(502).json({
        error: "O Gemini não retornou uma resposta."
      });
    }

    return res.json({ answer });

  } catch (error) {
    console.error("Erro no servidor:", error);

    return res.status(500).json({
      error: "Erro interno ao conectar com a inteligência artificial."
    });
  }
});

// Inicialização
app.listen(PORT, () => {
  console.log(`NEXUS 07 online na porta ${PORT}`);
});
