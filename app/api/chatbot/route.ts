import { NextResponse } from "next/server";
import { retrieveChatbotContext } from "../../../lib/chatbotIndex";

const SITE_CONTEXT = `Jamia Madeenathunnoor is an institution combining Islamic tradition with contemporary academic and professional education.
Official website sections include:
- About: /about
- Programmes overview: /Programmes
- Junior School: /Programmes/Hs
- Senior School: /Programmes/Hss
- Graduate School: /Programmes/Bs
- Finishing School: /Programmes/finishing
- Rabbani Finishing School: /Programmes/rabbani
- On-campus locations: /campuses/OnCampuses
- Junior School campuses: /campuses/JuniorSchools
- Open School campuses: /campuses/OpenSchools
- Interstate campuses: /campuses/Interstate
- News: /newses
- Publications: /publication
- Contact: /contact
- Admission Prospectus: /admissions

Use only the supplied official context for verified claims. If it does not answer the question, provide a short general answer labelled "Unverified" and direct the visitor to /contact. Source links are returned separately, so do not add a Sources section to the answer body.`;

function sourceTitle(route: string) {
  const labels: Record<string, string> = { "/": "Jamia Madeenathunnoor home", "/about": "About Jamia", "/Programmes": "Programmes overview", "/Programmes/Hs": "Junior School", "/Programmes/Hss": "Senior School", "/Programmes/Bs": "Graduate School", "/Programmes/finishing": "Finishing School", "/Programmes/rabbani": "Rabbani Finishing School", "/campuses/OnCampuses": "On-campus locations", "/campuses/JuniorSchools": "Junior School campuses", "/campuses/OpenSchools": "Open School campuses", "/campuses/Interstate": "Interstate campuses", "/newses": "News", "/publication": "Publications", "/contact": "Contact Jamia", "/admissions": "Admission Prospectus" };
  return labels[route] || route.replace(/^\//, "").replaceAll("/", " · ");
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const messages = Array.isArray(body?.messages) ? body.messages.slice(-8) : [];
    if (!messages.length) return NextResponse.json({ error: "No message provided" }, { status: 400 });
    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "Chatbot is not configured yet." }, { status: 503 });

    const context = await retrieveChatbotContext(String(messages[messages.length - 1].content)).catch(() => []);
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://jamiamadeenathunnoor.org";
    const retrieved = context.map((item) => `[${item.title}](${siteUrl}${item.url})\n${item.text}`).join("\n\n");
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: process.env.GROQ_CHAT_MODEL || "openai/gpt-oss-120b",
        temperature: 0.2,
        max_tokens: 700,
        messages: [
          { role: "system", content: `You are Jamia Madeenathunnoor's public website assistant. Reply in the user's language, including Malayalam or Arabic when asked. Be concise and welcoming. Never claim access to private records.

Response format:
- Keep paragraphs short, with a blank line between them.
- Use bullet points or numbered lists for steps and multiple items.
- Bold key terms sparingly.
- Keep tables compact with no more than four columns.
- Wrap commands or code in fenced code blocks with a language name.
- Avoid wide ASCII art and long unbroken strings or URLs.
- Use standard Markdown with descriptive links, such as [Junior School](/Programmes/Hs). Never use HTML spacing entities, decorative bullet characters, or bare paths as link labels.
- Avoid repeating links in the Sources section when they already appear in the answer.

${SITE_CONTEXT}\n\nRetrieved website passages:\n${retrieved || "No matching indexed passage was found."}` },
          ...messages.map((message: { role: string; content: string }) => ({ role: message.role === "assistant" ? "assistant" : "user", content: String(message.content).slice(0, 4000) })),
        ],
      }),
    });
    const data = await response.json();
    if (!response.ok) return NextResponse.json({ error: data?.error?.message || `Model request failed (${response.status})` }, { status: 502 });
    return NextResponse.json({ text: data.choices?.[0]?.message?.content || "I could not prepare an answer. Please visit /contact.", sources: context.map((item) => ({ title: sourceTitle(item.url), url: `${siteUrl}${item.url}` })) });
  } catch (error) {
    console.error("Public chatbot error", error);
    return NextResponse.json({ error: "Unable to answer right now. Please visit /contact." }, { status: 500 });
  }
}
