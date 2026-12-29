import fs from "node:fs/promises";
import path from "node:path";

export type ChatbotChunk = { id: string; title: string; url: string; text: string; embedding?: number[] };
type ChatbotIndex = { version: 1; generatedAt: string; chunks: ChatbotChunk[] };

const INDEX_PATH = path.join(process.cwd(), ".data", "chatbot-index.json");
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://jamiamadeenathunnoor.org";
const ROUTES = ["/", "/about", "/Programmes", "/Programmes/Hs", "/Programmes/Hss", "/Programmes/Bs", "/Programmes/finishing", "/Programmes/rabbani", "/campuses/OnCampuses", "/campuses/JuniorSchools", "/campuses/OpenSchools", "/campuses/Interstate", "/alumni", "/contact", "/newses", "/publication", "/leadership/Senate", "/leadership/Academic", "/leadership/Exicutive", "/leadership/Finance"];

export async function loadChatbotIndex(): Promise<ChatbotIndex | null> {
  try { return JSON.parse(await fs.readFile(INDEX_PATH, "utf8")) as ChatbotIndex; } catch { return null; }
}

function cleanHtml(html: string) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
}

function chunks(title: string, url: string, text: string): ChatbotChunk[] {
  const words = text.split(/\s+/).filter(Boolean), result: ChatbotChunk[] = [];
  for (let i = 0; i < words.length; i += 280) result.push({ id: `${url}#${i}`, title, url, text: words.slice(i, i + 340).join(" ") });
  return result;
}

async function embed(text: string) {
  if (process.env.ENABLE_HF_EMBEDDINGS !== "true" || !process.env.HF_TOKEN) return undefined;
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    const response = await fetch("https://api-inference.huggingface.co/pipeline/feature-extraction/intfloat/multilingual-e5-small", { method: "POST", signal: controller.signal, headers: { Authorization: `Bearer ${process.env.HF_TOKEN}`, "Content-Type": "application/json" }, body: JSON.stringify({ inputs: `query: ${text}` }) });
    clearTimeout(timeout);
    if (!response.ok) return undefined;
    const value = await response.json();
    return Array.isArray(value?.[0]) ? value[0] as number[] : undefined;
  } catch { return undefined; }
}

export async function reindexChatbot() {
  const collected: ChatbotChunk[] = [];
  try {
    const prospectus = await fs.readFile(path.join(process.cwd(), "data", "chatbot", "admission-prospectus.txt"), "utf8");
    collected.push(...chunks("Admission Prospectus", "/admissions", prospectus));
  } catch (error) { console.warn("Admission prospectus was not found", error); }
  for (const route of ROUTES) {
    try { const response = await fetch(`${SITE_URL}${route}`, { cache: "no-store" }); if (response.ok) collected.push(...chunks(route, route, cleanHtml(await response.text()))); } catch (error) { console.warn("Chatbot crawl failed", route, error); }
  }
  const indexed = await Promise.all(collected.map(async (chunk) => ({ ...chunk, embedding: await embed(chunk.text) })));
  await fs.mkdir(path.dirname(INDEX_PATH), { recursive: true });
  await fs.writeFile(INDEX_PATH, JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), chunks: indexed }, null, 2), "utf8");
  return { generatedAt: new Date().toISOString(), chunks: indexed.length, embedded: indexed.filter((chunk) => chunk.embedding).length };
}

function lexicalScore(query: string, text: string) { const terms = query.toLowerCase().split(/\W+/).filter((term) => term.length > 2); return terms.reduce((score, term) => score + (text.toLowerCase().includes(term) ? 1 : 0), 0); }
function cosine(a: number[], b: number[]) { let dot = 0, aa = 0, bb = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) { dot += a[i] * b[i]; aa += a[i] ** 2; bb += b[i] ** 2; } return dot / (Math.sqrt(aa) * Math.sqrt(bb) || 1); }

export async function retrieveChatbotContext(query: string, limit = 5) {
  const index = await loadChatbotIndex(); if (!index) return [];
  const queryEmbedding = await embed(query);
  return [...index.chunks].map((chunk) => ({ chunk, score: queryEmbedding && chunk.embedding ? cosine(queryEmbedding, chunk.embedding) : lexicalScore(query, `${chunk.title} ${chunk.text}`) })).sort((a, b) => b.score - a.score).slice(0, limit).map(({ chunk }) => chunk);
}
