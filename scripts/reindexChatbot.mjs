import fs from "node:fs/promises";
import path from "node:path";

const site = process.env.NEXT_PUBLIC_SITE_URL || "https://jamiamadeenathunnoor.org";
const routes = ["/", "/about", "/Programmes", "/Programmes/Hs", "/Programmes/Hss", "/Programmes/Bs", "/Programmes/finishing", "/Programmes/rabbani", "/campuses/OnCampuses", "/campuses/JuniorSchools", "/campuses/OpenSchools", "/campuses/Interstate", "/alumni", "/contact", "/newses", "/publication", "/leadership/Senate", "/leadership/Academic", "/leadership/Exicutive", "/leadership/Finance"];
const clean = (html) => html.replace(/<script[\s\S]*?<\/script>/gi, " ").replace(/<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
const chunks = (title, url, text) => { const words = text.split(/\s+/).filter(Boolean); const result = []; for (let i = 0; i < words.length; i += 280) result.push({ id: `${url}#${i}`, title, url, text: words.slice(i, i + 340).join(" ") }); return result; };
const all = [];
for (const route of routes) { try { const response = await fetch(`${site}${route}`); if (response.ok) all.push(...chunks(route, route, clean(await response.text()))); } catch (error) { console.warn(`Skipped ${route}`, error.message); } }
const output = path.join(process.cwd(), ".data", "chatbot-index.json");
await fs.mkdir(path.dirname(output), { recursive: true });
await fs.writeFile(output, JSON.stringify({ version: 1, generatedAt: new Date().toISOString(), chunks: all }, null, 2));
console.log({ generatedAt: new Date().toISOString(), chunks: all.length, embedded: 0, note: "Lexical index created. Set ENABLE_HF_EMBEDDINGS=true only when Hugging Face networking is available." });
