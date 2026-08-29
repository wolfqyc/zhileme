import { NextResponse } from "next/server";

const extractText = (payload: any) => {
  const content = payload?.output?.choices?.[0]?.message?.content;
  if (Array.isArray(content)) return content.map((item) => item?.text ?? item?.transcription ?? "").join("").trim();
  if (typeof content === "string") return content.trim();
  return String(payload?.output?.text ?? payload?.output?.transcription ?? "").trim();
};

export async function POST(request: Request) {
  const apiKey = process.env.DASHSCOPE_API_KEY;
  if (!apiKey) return NextResponse.json({ error: "服务端尚未配置 DASHSCOPE_API_KEY" }, { status: 503 });
  const form = await request.formData();
  const audio = form.get("audio");
  if (!(audio instanceof File)) return NextResponse.json({ error: "未收到录音文件" }, { status: 400 });
  if (audio.size > 10 * 1024 * 1024) return NextResponse.json({ error: "录音文件不能超过 10MB" }, { status: 413 });

  const bytes = Buffer.from(await audio.arrayBuffer()).toString("base64");
  const mime = audio.type || "audio/webm";
  const format = mime.includes("webm") ? "opus" : mime.includes("mp4") || mime.includes("m4a") ? "mp4" : mime.includes("mpeg") ? "mp3" : mime.split("/")[1]?.split(";")[0] || "wav";
  const dataMime = mime.includes("webm") ? "audio/opus" : mime;
  const response = await fetch("https://dashscope.aliyuncs.com/api/v1/services/aigc/multimodal-generation/generation", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json", "X-DashScope-SSE": "disable" },
    body: JSON.stringify({
      model: "qwen-audio-3.0-asr-flash",
      input: { messages: [{ role: "user", content: [{ type: "input_audio", input_audio: { data: `data:${dataMime};base64,${bytes}` } }] }] },
      parameters: { format, language_hints: ["zh"] },
    }),
  });
  const raw = await response.text();
  let payload: any = {};
  try { payload = JSON.parse(raw); } catch { payload = { message: raw.slice(0, 240) }; }
  if (!response.ok) return NextResponse.json({ error: payload?.message || `语音转写服务请求失败（${response.status}）` }, { status: response.status });
  const text = extractText(payload);
  if (!text) return NextResponse.json({ error: "没有识别到语音内容" }, { status: 422 });
  return NextResponse.json({ text });
}
