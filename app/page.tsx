"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type CardCategory = "健身运动" | "内容会员" | "购物折扣" | "其他会员";
type DurationUnit = "月" | "季度" | "半年" | "一年" | "两年" | "三年";
type UsageUnit = "次" | "天" | "会话" | "本" | "项目";
type MemberCard = {
  id: string; name: string; provider: string; category: CardCategory;
  price: number; unitPrice: number; usedCount: number;
  startDate: string; endDate: string; durationUnit?: DurationUnit; usageUnit?: UsageUnit; aliases: string[]; autoRenew: boolean;
  logo?: string;
};
type ChatMessage = { id: string; role: "user" | "assistant"; text: string; tone?: "success" | "neutral" };
type UsageRecord = { id: string; date: string; count: number; source: "打卡" | "对话" };
type View = "today" | "renewal";
type SpeechEvent = { results: ArrayLike<{ 0: { transcript: string } }> };
type Recognition = {
  lang: string; interimResults: boolean; continuous: boolean;
  onresult: ((event: SpeechEvent) => void) | null; onstart: (() => void) | null; onend: (() => void) | null;
  onerror: (() => void) | null; start: () => void; stop: () => void;
};
type RecognitionConstructor = new () => Recognition;
declare global {
  interface Window {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  }
}

const seedCards: MemberCard[] = [
  { id: "gym", name: "健身年卡", provider: "超级猩猩", category: "健身运动", price: 2400, unitPrice: 80, usedCount: 20, startDate: "2026-01-15", endDate: "2027-01-14", aliases: ["健身房", "练背", "撸铁", "铁馆"], autoRenew: false },
  { id: "book", name: "听书年卡", provider: "得到", category: "内容会员", price: 199, unitPrice: 5, usedCount: 16, startDate: "2026-03-01", endDate: "2027-02-28", aliases: ["听书", "得到听书", "听完", "读书"], autoRenew: false },
  { id: "plus", name: "PLUS 年卡", provider: "京东", category: "购物折扣", price: 99, unitPrice: 6, usedCount: 9, startDate: "2025-09-18", endDate: "2026-09-17", aliases: ["京东", "plus", "运费券"], autoRenew: true },
];
const demoCards: MemberCard[] = [
  { id: "demo-swim", name: "健身月卡", provider: "乐客健身", category: "健身运动", price: 320, unitPrice: 35, usedCount: 12, startDate: "2026-08-01", endDate: "2026-09-01", aliases: ["健身", "健身房", "游泳", "泳池"], autoRenew: false, logo: "/logos/lekker-fitness.png" },
  { id: "demo-iqiyi", name: "黄金年卡", provider: "爱奇艺", category: "内容会员", price: 248, unitPrice: 25, usedCount: 8, startDate: "2025-09-02", endDate: "2026-09-02", aliases: ["爱奇艺", "看剧"], autoRenew: true, logo: "/logos/iqiyi.png" },
  { id: "demo-book", name: "电子书年卡", provider: "得到", category: "内容会员", price: 199, unitPrice: 15, usedCount: 10, startDate: "2025-09-04", endDate: "2026-09-04", aliases: ["电子书", "得到电子书"], autoRenew: false, logo: "/logos/dedao.png" },
  { id: "demo-hemamart", name: "年度会员", provider: "盒马", category: "购物折扣", price: 218, unitPrice: 12, usedCount: 13, startDate: "2025-09-06", endDate: "2026-09-06", aliases: ["盒马", "买菜"], autoRenew: false },
  { id: "demo-coffee", name: "咖啡月卡", provider: "瑞幸咖啡", category: "购物折扣", price: 89, unitPrice: 18, usedCount: 3, startDate: "2026-08-08", endDate: "2026-09-08", aliases: ["瑞幸", "咖啡"], autoRenew: false },
  { id: "demo-cinema", name: "观影年卡", provider: "万达影城", category: "内容会员", price: 399, unitPrice: 45, usedCount: 7, startDate: "2025-09-11", endDate: "2026-09-11", aliases: ["电影", "看电影"], autoRenew: false },
  { id: "demo-yoga", name: "瑜伽季卡", provider: "梵音瑜伽", category: "健身运动", price: 980, unitPrice: 120, usedCount: 6, startDate: "2026-06-15", endDate: "2026-09-15", aliases: ["瑜伽", "拉伸"], autoRenew: false },
  { id: "demo-music", name: "黑胶会员", provider: "网易云音乐", category: "内容会员", price: 158, unitPrice: 12, usedCount: 9, startDate: "2025-09-18", endDate: "2026-09-18", aliases: ["网易云", "听歌"], autoRenew: true, logo: "/logos/netease.png" },
  { id: "demo-theme", name: "乐园年卡", provider: "环球影城", category: "其他会员", price: 699, unitPrice: 180, usedCount: 3, startDate: "2025-09-21", endDate: "2026-09-21", aliases: ["环球影城", "游乐园"], autoRenew: false, logo: "/logos/universal.png" },
  { id: "demo-cloud", name: "超级会员", provider: "百度网盘", category: "其他会员", price: 288, unitPrice: 0, usedCount: 14, startDate: "2025-09-25", endDate: "2026-09-25", aliases: ["百度网盘", "网盘"], autoRenew: false, logo: "/logos/baidu-netdisk.png" },
];
const demoKeepIds = new Set(["demo-swim", "demo-music", "demo-book", "demo-iqiyi", "demo-theme", "demo-cloud"]);
const knownDemoIds = new Set([...seedCards.map((card) => card.id), ...demoCards.map((card) => card.id)]);
const initialCards = demoCards.filter((card) => demoKeepIds.has(card.id));
const categoryKeywords: Record<CardCategory, string[]> = {
  健身运动: ["健身", "运动", "游泳", "练", "瑜伽", "撸铁"],
  内容会员: ["听书", "看书", "读完", "听完", "电影", "视频"],
  购物折扣: ["购物", "下单", "买了", "运费", "优惠"],
  其他会员: ["使用", "用了"],
};
const newId = () => `${Date.now()}-${Math.random().toString(16).slice(2)}`;
const money = (value: number) => new Intl.NumberFormat("zh-CN", { style: "currency", currency: "CNY", maximumFractionDigits: value >= 100 ? 0 : 2 }).format(value);
const daysUntil = (date: string) => Math.ceil((new Date(`${date}T23:59:59`).getTime() - Date.now()) / 86400000);
const dateText = (date: string) => date.split("-").map((part, index) => index === 0 ? `${part}年` : index === 1 ? `${Number(part)}月` : `${Number(part)}日`).join("");
const parseQuantity = (text: string) => {
  const arabic = text.match(/(\d+)\s*(次|本|回)/);
  if (arabic) return Math.max(1, Number(arabic[1]));
  const values: Record<string, number> = { 两次: 2, 两本: 2, 三次: 3, 三本: 3 };
  return Object.entries(values).find(([key]) => text.includes(key))?.[1] ?? 1;
};
const dateLabel = (text: string) => text.includes("前天") ? "前天" : text.includes("昨天") ? "昨天" : "今天";
const durationLabel = (unit?: DurationUnit) => unit ?? "一年";
const usageUnitLabel = (unit?: UsageUnit) => unit ?? "次";
const decisionState = (card: MemberCard) => {
  if (!card.unitPrice) return "insufficient" as const;
  return card.usedCount >= Math.ceil(card.price / card.unitPrice) ? "recommend" as const : "avoid" as const;
};

export default function Home() {
  const [cards, setCards] = useState(initialCards);
  const [messages, setMessages] = useState<ChatMessage[]>([{ id: "hello", role: "assistant", text: "告诉我你刚刚用了什么会员，我来帮你记录。" }]);
  const [input, setInput] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [voiceError, setVoiceError] = useState("");
  const [voiceStatus, setVoiceStatus] = useState("");
  const [showAddCard, setShowAddCard] = useState(false);
  const [showEditCard, setShowEditCard] = useState(false);
  const [pending, setPending] = useState<string[]>([]);
  const [pendingText, setPendingText] = useState("");
  const [lastRecord, setLastRecord] = useState<{ cardId: string; count: number } | null>(null);
  const [celebrateCardId, setCelebrateCardId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ text: string; celebrate: boolean } | null>(null);
  const [usageRecords, setUsageRecords] = useState<Record<string, UsageRecord[]>>({});
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<View>("today");
  const [decisionCardId, setDecisionCardId] = useState<string | null>(null);
  const [handledRenewals, setHandledRenewals] = useState<Record<string, string>>({});
  const [hydrated, setHydrated] = useState(false);
  const recognitionRef = useRef<Recognition | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);

  useEffect(() => {
    const stored = window.localStorage.getItem("member-cards-v1");
    const storedRecords = window.localStorage.getItem("member-usage-v1");
    const storedHandledRenewals = window.localStorage.getItem("member-renewal-handled-v1");
    if (stored) {
      try {
        const savedCards = JSON.parse(stored) as MemberCard[];
        setCards(savedCards.filter((card) => !knownDemoIds.has(card.id) || demoKeepIds.has(card.id)));
      }
      catch { window.localStorage.removeItem("member-cards-v1"); }
    }
    if (storedRecords) {
      try { setUsageRecords(JSON.parse(storedRecords) as Record<string, UsageRecord[]>); }
      catch { window.localStorage.removeItem("member-usage-v1"); }
    }
    if (storedHandledRenewals) {
      try { setHandledRenewals(JSON.parse(storedHandledRenewals) as Record<string, string>); }
      catch { window.localStorage.removeItem("member-renewal-handled-v1"); }
    }
    setCards((current) => {
      const retained = current.filter((card) => !knownDemoIds.has(card.id) || demoKeepIds.has(card.id));
      const existingIds = new Set(retained.map((card) => card.id));
      const merged = [...retained, ...demoCards.filter((card) => demoKeepIds.has(card.id) && !existingIds.has(card.id))];
      return merged.map((card) => {
        const demo = demoCards.find((item) => item.id === card.id);
        if (!demo) return card;
        return { ...card, provider: demo.provider, name: demo.name, aliases: demo.aliases, logo: demo.logo, usedCount: card.id === "demo-swim" ? 12 : card.usedCount, unitPrice: card.id === "demo-cloud" ? 0 : card.unitPrice };
      });
    });
    if (!window.localStorage.getItem("member-demo-seeded-v1")) window.localStorage.setItem("member-demo-seeded-v1", "1");
    setHydrated(true);
  }, []);
  useEffect(() => { if (hydrated) window.localStorage.setItem("member-cards-v1", JSON.stringify(cards)); }, [cards, hydrated]);
  useEffect(() => { if (hydrated) window.localStorage.setItem("member-usage-v1", JSON.stringify(usageRecords)); }, [usageRecords, hydrated]);
  useEffect(() => { if (hydrated) window.localStorage.setItem("member-renewal-handled-v1", JSON.stringify(handledRenewals)); }, [handledRenewals, hydrated]);

  const activeCards = useMemo(() => cards.filter((card) => daysUntil(card.endDate) >= 0), [cards]);
  const addMessage = (message: ChatMessage, duration = 0) => {
    setMessages((current) => [...current, message]);
    if (duration > 0) {
      window.setTimeout(() => setMessages((current) => current.filter((item) => item.id !== message.id)), duration);
    }
  };
  const assistant = (text: string, tone: ChatMessage["tone"] = "neutral", transient = tone === "success") =>
    addMessage({ id: newId(), role: "assistant", text, tone }, transient ? 2800 : 0);

  const showToast = (text: string, celebrate = false) => {
    setToast({ text, celebrate });
    window.setTimeout(() => setToast((current) => current?.text === text ? null : current), 2800);
  };

  const recordUsage = (cardId: string, count: number, original: string, source: UsageRecord["source"] = "对话", feedback: "auto" | "confirmed" | "checkin" = "confirmed") => {
    const card = cards.find((item) => item.id === cardId);
    if (!card) return;
    const before = card.usedCount;
    const after = before + count;
    const beforeCost = before ? card.price / before : card.price;
    const afterCost = card.price / after;
    const breakEven = card.unitPrice ? Math.ceil(card.price / card.unitPrice) : 0;
    const gap = Math.max(0, breakEven - after);
    setCards((current) => current.map((item) => item.id === cardId ? { ...item, usedCount: after } : item));
    setUsageRecords((current) => ({ ...current, [cardId]: [...(current[cardId] ?? []), { id: newId(), date: new Date().toISOString(), count, source }] }));
    setPending([]); setPendingText(""); setLastRecord({ cardId, count });
    window.setTimeout(() => setLastRecord((current) => current?.cardId === cardId && current.count === count ? null : current), 3000);
    if (feedback === "auto") {
      showToast(`已记录：${card.provider} · ${card.name}  使用 +${count}`, true);
      setCelebrateCardId(cardId);
      window.setTimeout(() => setCelebrateCardId((current) => current === cardId ? null : current), 900);
    } else if (feedback === "confirmed") {
      showToast(`已记录：${card.provider} · ${card.name}  使用 +${count}`);
    }
    assistant(`已记到「${card.provider} · ${card.name}」：${dateLabel(original)}使用 ${count} 次。单次均摊从 ${money(beforeCost)} 降到 ${money(afterCost)}，${gap ? `距离回本还差 ${gap} 次` : "已经超过按次购买的平衡点"}。`, "success");
  };

  const useOnce = (cardId: string) => {
    recordUsage(cardId, 1, "今天", "打卡");
    setCelebrateCardId(cardId);
    window.setTimeout(() => setCelebrateCardId((current) => current === cardId ? null : current), 900);
  };

  const processInput = (raw: string, fromVoice = false) => {
    const text = raw.trim();
    if (!text) return;
    addMessage({ id: newId(), role: "user", text }, 2800);
    setInput(""); setLastRecord(null);
    if (/(明天|准备|打算|想去|计划|下周)/.test(text)) {
      assistant("听起来这是一个未来计划，我先不记入使用次数。等你用完后告诉我就好。");
      return;
    }
    const scored = cards.map((card) => {
      let score = 0;
      [card.name, card.provider, ...card.aliases].filter((term) => term.length > 1).forEach((term) => {
        if (text.toLowerCase().includes(term.toLowerCase())) score += term === card.provider ? 4 : 5;
      });
      categoryKeywords[card.category].forEach((term) => { if (text.includes(term)) score += 3; });
      return { card, score };
    }).filter((item) => item.score > 0).sort((a, b) => b.score - a.score);
    const top = scored[0]; const second = scored[1];
    if (top && top.score >= 5 && (!second || top.score - second.score >= 3)) {
      recordUsage(top.card.id, parseQuantity(text), text, "对话", fromVoice ? "auto" : "confirmed");
      return;
    }
    const candidates = scored.length ? scored.slice(0, 3).map((item) => item.card.id) : cards.slice(0, 3).map((item) => item.id);
    setPending(candidates); setPendingText(text);
    assistant(scored.length ? "我找到了几个可能的会员，但还不够确定。你用的是哪一张？" : "我还没认出对应的会员卡，请选择一张，我会记住这次表达。");
  };

  const submitText = (event: FormEvent) => { event.preventDefault(); processInput(input); };
  const toggleVoice = async () => {
    console.info("[值了么语音] 点击麦克风", { isListening, time: new Date().toISOString() });
    if (isListening) { console.info("[值了么语音] 请求停止录音"); mediaRecorderRef.current?.stop(); return; }
    setVoiceError("");
    setVoiceStatus("已点击，正在请求麦克风权限…");
    if (!window.isSecureContext) { setVoiceError("当前页面是 HTTP 非安全连接，手机浏览器会禁止网页录音，请改用 HTTPS。" ); setVoiceStatus("未开始：HTTP 页面无法调用麦克风"); return; }
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) { setVoiceError("当前浏览器不支持网页录音，请改用 Safari/Chrome。" ); setVoiceStatus("未开始：浏览器不支持录音"); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      audioChunksRef.current = [];
      recorder.onstart = () => { console.info("[值了么语音] 已开始录音"); setIsListening(true); setVoiceStatus("正在录音，请说话…"); };
      recorder.ondataavailable = (event) => { if (event.data.size) audioChunksRef.current.push(event.data); };
      recorder.onerror = () => { console.warn("[值了么语音] 录音错误"); setIsListening(false); setVoiceStatus("录音失败，请重试"); stream.getTracks().forEach((track) => track.stop()); };
      recorder.onstop = async () => {
        console.info("[值了么语音] 录音结束，开始上传转写"); setIsListening(false); stream.getTracks().forEach((track) => track.stop());
        const audioBlob = new Blob(audioChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        if (!audioBlob.size) { setVoiceStatus("没有录到声音，请重试"); return; }
        setVoiceStatus("正在转成文字…");
        try {
          const form = new FormData(); form.append("audio", audioBlob, `voice.${recorder.mimeType.includes("mp4") ? "m4a" : "webm"}`);
          const response = await fetch("/api/transcribe", { method: "POST", body: form });
          const rawResult = await response.text();
          let result: { text?: string; error?: string } = {};
          try { result = JSON.parse(rawResult); } catch { throw new Error(rawResult.slice(0, 240) || "服务端返回了无法解析的错误"); }
          if (!response.ok) throw new Error(result.error || "语音转写失败");
          if (!result.text?.trim()) throw new Error("没有识别到可记录的内容");
          console.info("[值了么语音] 收到转写结果", { text: result.text }); setVoiceStatus("已识别，正在记录…"); processInput(result.text, true);
        } catch (error) { console.warn("[值了么语音] 转写失败", error); setVoiceError(error instanceof Error ? error.message : "语音转写失败，请重试"); setVoiceStatus("转写失败"); }
      };
      mediaRecorderRef.current = recorder; recorder.start();
    } catch (error) { console.warn("[值了么语音] 无法取得麦克风", error); setIsListening(false); setVoiceError("无法使用麦克风，请检查浏览器权限后重试。" ); setVoiceStatus("权限失败：未取得麦克风"); }
  };
  const undo = () => {
    if (!lastRecord) return;
    setCards((current) => current.map((card) => card.id === lastRecord.cardId ? { ...card, usedCount: Math.max(0, card.usedCount - lastRecord.count) } : card));
    setUsageRecords((current) => ({ ...current, [lastRecord.cardId]: (current[lastRecord.cardId] ?? []).slice(0, -1) }));
    setLastRecord(null); assistant("刚才的使用记录已撤销。", "neutral", true);
  };

  const selectedCard = selectedCardId ? cards.find((card) => card.id === selectedCardId) ?? null : null;
  const selectedRecords = selectedCard ? usageRecords[selectedCard.id] ?? [] : [];
  const renewalCards = activeCards.filter((card) => daysUntil(card.endDate) <= 30 && handledRenewals[card.id] !== card.endDate).sort((a, b) => daysUntil(a.endDate) - daysUntil(b.endDate));
  const decisionCard = decisionCardId ? cards.find((card) => card.id === decisionCardId) ?? null : null;
  const decisionBreakEven = decisionCard?.unitPrice ? Math.ceil(decisionCard.price / decisionCard.unitPrice) : 0;
  const decisionSingleValue = decisionCard ? decisionCard.usedCount * decisionCard.unitPrice : 0;
  const decisionSavings = decisionCard ? decisionSingleValue - decisionCard.price : 0;
  const addCard = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const card: MemberCard = {
      id: newId(), name: String(data.get("name")), provider: String(data.get("provider")),
      category: String(data.get("category")) as CardCategory, price: Number(data.get("price")),
      unitPrice: Number(data.get("unitPrice") || 0), usedCount: Number(data.get("usedCount")),
      startDate: String(data.get("startDate")), endDate: String(data.get("endDate")), durationUnit: String(data.get("durationUnit") || "一年") as DurationUnit, usageUnit: String(data.get("usageUnit") || "次") as UsageUnit,
      aliases: String(data.get("aliases")).split(/[，,、]/).map((alias) => alias.trim()).filter(Boolean),
      autoRenew: data.get("autoRenew") === "on",
    };
    setCards((current) => [card, ...current]); setShowAddCard(false);
    assistant(`「${card.provider} · ${card.name}」已经添加好了。以后你可以直接说常用别名来记录。`, "success");
  };
  const editCard = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedCard) return;
    const data = new FormData(event.currentTarget);
    const updated: MemberCard = {
      ...selectedCard,
      name: String(data.get("name") || ""), provider: String(data.get("provider") || ""),
      category: String(data.get("category")) as CardCategory, price: Number(data.get("price") || 0),
      unitPrice: Number(data.get("unitPrice") || 0), usedCount: Number(data.get("usedCount") || 0),
      startDate: String(data.get("startDate") || ""), endDate: String(data.get("endDate") || ""),
      durationUnit: String(data.get("durationUnit") || "一年") as DurationUnit,
      usageUnit: String(data.get("usageUnit") || "次") as UsageUnit,
      aliases: String(data.get("aliases") || "").split(/[，,、]/).map((alias) => alias.trim()).filter(Boolean),
      autoRenew: data.get("autoRenew") === "on",
    };
    setCards((current) => current.map((card) => card.id === updated.id ? updated : card));
    setShowEditCard(false);
    assistant(`「${updated.provider} · ${updated.name}」的信息已更新。`, "success");
  };

  return (
    <div className={`app-shell ${activeView === "renewal" ? "renewal-view" : ""}`}>
      <aside className="sidebar">
        <div className="brand"><span className="brand-mark">值</span><div><strong>值了么</strong><small>让每张会员卡都物有所值</small></div></div>
        <nav aria-label="主要导航">
          <button className={`nav-item ${activeView === "today" && !selectedCard ? "active" : ""}`} onClick={() => { setActiveView("today"); setSelectedCardId(null); }}><span>▣</span>会员卡</button>
          <button className={`nav-item ${activeView === "renewal" && !selectedCard ? "active" : ""}`} onClick={() => { setActiveView("renewal"); setSelectedCardId(null); }}><span>◷</span>续费{renewalCards.length > 0 && <b className="nav-badge" aria-label={`${renewalCards.length} 张会员卡待续费`}>{Math.min(renewalCards.length, 9)}</b>}</button>
        </nav>
        <div className="sidebar-insight"><span>本月小目标</span><strong>再用 8 次</strong><p>预计能让两张会员卡达到回本线</p><i><b /></i></div>
        <div className="profile"><span>Q</span><div><strong>我的会员钱包</strong><small>{activeCards.length} 张有效卡片</small></div><b>•••</b></div>
      </aside>

      <main>
        {!selectedCard && <header className={`topbar ${activeView === "renewal" ? "renewal-topbar" : ""}`}>
          <div><span>{activeView === "renewal" ? "到期前，做出更划算的选择" : "8 月 28 日 · 星期五"}</span><h1>{activeView === "renewal" ? "续费" : "今天，让会员更值一点"}</h1></div>
          {activeView === "today" && <button className="add-button" onClick={() => setShowAddCard(true)}>添加</button>}
        </header>}

        {selectedCard ? <section className="detail-page">
          <div className="detail-actions"><button className="back-button" onClick={() => setSelectedCardId(null)}>← 返回</button><button className="edit-button" onClick={() => setShowEditCard(true)}>编辑</button></div>
          <div className={`detail-hero ${selectedCard.category}`}>
            <div className="card-heading"><span className="card-symbol">{selectedCard.logo ? <img src={selectedCard.logo} alt={`${selectedCard.provider} Logo`} /> : selectedCard.category === "健身运动" ? "力" : selectedCard.category === "内容会员" ? "阅" : "购"}</span><div className="card-title"><small>{selectedCard.provider}</small><h2>{selectedCard.name}</h2></div><i className={daysUntil(selectedCard.endDate) <= 30 ? "warning" : ""}>{daysUntil(selectedCard.endDate) < 0 ? "已过期" : `剩 ${daysUntil(selectedCard.endDate)} 天`}</i></div>
            <div className="detail-metrics"><div><small>已使用</small><strong>{selectedCard.usedCount}<em>{usageUnitLabel(selectedCard.usageUnit)}</em></strong></div><div><small>{selectedCard.unitPrice ? "再用" : "记录方式"}</small><strong>{selectedCard.unitPrice ? <>{Math.max(0, Math.ceil(selectedCard.price / selectedCard.unitPrice) - selectedCard.usedCount)}<em>次回本</em></> : usageUnitLabel(selectedCard.usageUnit)}</strong></div><div><small>{selectedCard.unitPrice ? "回本进度" : "回本进度"}</small><strong>{selectedCard.unitPrice ? `${Math.round(selectedCard.usedCount / Math.ceil(selectedCard.price / selectedCard.unitPrice) * 100)}%` : "—"}</strong></div><div><small>有效期至</small><strong>{dateText(selectedCard.endDate)}<em>{durationLabel(selectedCard.durationUnit)}</em></strong></div></div>
          </div>
          <div className="detail-section-heading"><div><h2>使用记录</h2><p>每一次使用，都会让回本更近一点。</p></div><button className="use-button" onClick={() => useOnce(selectedCard.id)}>使用+1</button></div>
          <div className="usage-list">{selectedRecords.length ? [...selectedRecords].reverse().map((record) => <div className="usage-row" key={record.id}><span className="usage-date">{new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric" }).format(new Date(record.date))}</span><strong>使用 {record.count} 次</strong><small>{record.source === "打卡" ? "手动打卡" : "对话记录"}</small></div>) : <div className="empty-usage"><span>＋</span><strong>还没有详细记录</strong><p>从今天开始，用“使用+1”留下第一条记录。</p></div>}</div>
        </section> : activeView === "renewal" ? <section className="renewal-page">
          <div className="renewal-intro"><div><h2>需要你做决定的会员</h2><p>先看提醒，再打开续费决策。</p></div><span>{renewalCards.length} 张待处理</span></div>
          {renewalCards.length ? <div className="renewal-list">{renewalCards.map((card) => {
            const days = daysUntil(card.endDate);
            const state = decisionState(card);
            const stateLabel = state === "recommend" ? "建议续费" : state === "insufficient" ? "信息不足" : "暂不建议续费";
            return <article className="renewal-card" key={card.id}>
              <div className="renewal-card-top"><div className="renewal-card-main"><span className="card-symbol">{card.logo ? <img src={card.logo} alt={`${card.provider} Logo`} /> : card.category === "健身运动" ? "力" : card.category === "内容会员" ? "阅" : "购"}</span><div><small>{card.provider}</small><h3>{card.name}</h3></div></div><div className={days <= 7 ? "renewal-card-days urgent" : "renewal-card-days"}><strong>{days < 0 ? "—" : days}</strong><span>{days < 0 ? "已过期" : "天到期"}</span></div></div>
              <div className="renewal-card-footer"><div><p>有效期至 {dateText(card.endDate)} · {durationLabel(card.durationUnit)}{card.autoRenew ? " · 自动续费" : ""}</p><span className={state === "recommend" ? "renewal-status recommend" : state === "insufficient" ? "renewal-status insufficient" : "renewal-status avoid"}>{stateLabel}</span></div><button className="decision-button" onClick={() => setDecisionCardId(card.id)}>续费决策 <span>→</span></button></div>
            </article>;
          })}</div> : <div className="renewal-empty"><strong>目前没有需要处理的续费</strong><p>有会员进入到期前 30 天，这里会出现提醒。</p></div>}
        </section> : <section className="members">
          <div className="section-heading"><div><h2>我的会员</h2><p>每多用一次，单次成本就更低一点。</p></div></div>
          <div className="card-grid">{cards.map((card) => {
            const breakEven = card.unitPrice ? Math.ceil(card.price / card.unitPrice) : 0;
            const progress = breakEven ? card.usedCount / breakEven * 100 : 0;
            const visualProgress = Math.min(100, progress);
            const days = daysUntil(card.endDate);
            const remaining = Math.max(0, breakEven - card.usedCount);
            return <article className={`member-card ${card.category} ${celebrateCardId === card.id ? "celebrating" : ""}`} key={card.id} role="button" tabIndex={0} onClick={(event) => { if (!(event.target as HTMLElement).closest("button")) setSelectedCardId(card.id); }} onKeyDown={(event) => { if ((event.key === "Enter" || event.key === " ") && event.target === event.currentTarget) setSelectedCardId(card.id); }}>
              <div className="card-heading"><span className="card-symbol">{card.logo ? <img src={card.logo} alt={`${card.provider} Logo`} /> : card.category === "健身运动" ? "力" : card.category === "内容会员" ? "阅" : "购"}</span><div className="card-title"><small>{card.provider}</small><h3>{card.name}</h3></div><i className={days <= 30 ? "warning" : ""}>{days < 0 ? "已过期" : `剩 ${days} 天`}</i></div>
              <div className="expiry">有效期至 {dateText(card.endDate)} · {durationLabel(card.durationUnit)}</div>
              <div className="repay-callout">
                {breakEven === 0 ? <span className="repay-text">已使用 <strong>{card.usedCount}<small>{usageUnitLabel(card.usageUnit)}</small></strong></span> : <span className="repay-stack"><span className="used-count">已使用 {card.usedCount} 次</span>{remaining > 0 ? <span className="repay-text">再用 <strong>{remaining}<small>次</small></strong> 回本</span> : <span className="repay-text"><strong>已回本</strong></span>}</span>}
                <em>{breakEven ? `${Math.round(progress)}%` : "记录中"}</em>
              </div>
              <div className="progress"><span style={{ width: `${visualProgress}%` }} /></div>
              <button className={`use-button ${celebrateCardId === card.id ? "celebrating" : ""}`} onClick={(event) => { event.stopPropagation(); useOnce(card.id); }} disabled={days < 0}>{celebrateCardId === card.id ? "又近一步！" : "使用+1"}</button>
              {celebrateCardId === card.id && <span className="celebration" aria-hidden="true"><i /><i /><i /><i /></span>}
            </article>;
          })}</div>
        </section>}
      </main>

      <div className="floating-chat">
        {toast && <div className={`action-toast ${toast.celebrate ? "celebrate" : ""}`} role="status" aria-live="polite"><span>{toast.text}</span>{toast.celebrate && <i className="toast-confetti" aria-hidden="true"><b /><b /><b /><b /></i>}</div>}
        {pending.length > 0 && <div className="chat-panel" aria-live="polite"><div className="candidates">{pending.map((id) => { const card = cards.find((item) => item.id === id); return card ? <button key={id} onClick={() => recordUsage(id, parseQuantity(pendingText), pendingText)}><strong>{card.provider}</strong><small>{card.name}</small></button> : null; })}</div></div>}
        {voiceStatus && <div className="voice-status" aria-live="polite">{voiceStatus}</div>}
        <form className={`voice-composer ${isListening ? "listening" : ""}`} onSubmit={submitText}>
          <button type="button" className="mic-button" onClick={toggleVoice} aria-label={isListening ? "停止录音" : "开始语音记录"}>
            {isListening ? <span className="sound-wave"><i /><i /><i /><i /></span> : <span className="mic-glyph" />}
          </button>
          <input value={input} onChange={(event) => { setInput(event.target.value); if (voiceError) setVoiceError(""); }} placeholder={voiceError || (isListening ? "正在听你说…" : "例如：今天去健身房练了一次")} aria-label="输入使用记录" />
          <button className="send-button" type="submit" disabled={!input.trim()} aria-label="发送">↑</button>
        </form>
      </div>

      {decisionCard && <div className="modal-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) setDecisionCardId(null); }}>
        <section className="decision-modal" role="dialog" aria-modal="true" aria-labelledby="decision-title">
          <div className="modal-heading"><div><span>续费决策</span><h2 id="decision-title">{decisionCard.provider} · {decisionCard.name}</h2><p>基于你目前的使用记录，给出一条清晰建议。</p></div><button onClick={() => setDecisionCardId(null)} aria-label="关闭">×</button></div>
          <div className="decision-body">
            <div className={decisionBreakEven && decisionSavings > 0 ? "decision-result positive" : "decision-result caution"}><small>建议</small><strong>{decisionBreakEven === 0 ? "还需要补充单次价格" : decisionSavings > 0 ? "建议续费" : "暂不建议续费"}</strong><p>{decisionBreakEven === 0 ? "填写单次购买价格后，才能比较续费是否划算。" : decisionSavings > 0 ? "按已使用 " + decisionCard.usedCount + " 次估算，续费比按次购买约省 " + money(decisionSavings) + "。" : "目前使用 " + decisionCard.usedCount + " 次，尚未达到 " + decisionBreakEven + " 次的回本线。"}</p></div>
            <div className="decision-stats"><div><small>回本线</small><strong>{decisionBreakEven ? decisionBreakEven + " 次" : "—"}</strong></div><div><small>已使用</small><strong>{decisionCard.usedCount} 次</strong></div><div><small>距离到期</small><strong>{Math.max(0, daysUntil(decisionCard.endDate))} 天</strong></div></div>
            <div className="decision-note">有效期至 {dateText(decisionCard.endDate)}{decisionCard.autoRenew ? " · 已开启自动续费" : " · 当前未开启自动续费"}</div>
          </div>
          <div className="modal-actions"><button type="button" onClick={() => setDecisionCardId(null)}>知道了</button><button type="button" onClick={() => { setHandledRenewals((current) => ({ ...current, [decisionCard.id]: decisionCard.endDate })); setDecisionCardId(null); }}>记为已处理</button></div>
        </section>
      </div>}

      {showAddCard && <div className="modal-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) setShowAddCard(false); }}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="add-title">
          <div className="modal-heading"><div><span>新增会员</span><h2 id="add-title">把一张卡交给我管理</h2><p>关键数据只需认真填一次，以后使用直接说。</p></div><button onClick={() => setShowAddCard(false)} aria-label="关闭">×</button></div>
          <form onSubmit={addCard}>
            <div className="form-grid">
              <label><span>卡片名称</span><input name="name" required placeholder="例如：健身年卡" /></label>
              <label><span>品牌或商家</span><input name="provider" required placeholder="例如：超级猩猩" /></label>
              <label><span>会员类型</span><select name="category" defaultValue="健身运动"><option>健身运动</option><option>内容会员</option><option>购物折扣</option><option>其他会员</option></select></label>
              <label><span>会员周期</span><select name="durationUnit" defaultValue="一年"><option>月</option><option>季度</option><option>半年</option><option>一年</option><option>两年</option><option>三年</option></select></label>
              <label><span>记录单位</span><select name="usageUnit" defaultValue="次"><option>次</option><option>天</option><option>会话</option><option>本</option><option>项目</option></select></label>
              <label><span>实际支付金额</span><input name="price" required min="0" step="0.01" type="number" placeholder="2400" /></label>
              <label><span>单次购买价格（可选）</span><input name="unitPrice" min="0" step="0.01" type="number" placeholder="没有标准单次价格可留空" /></label>
              <label><span>已经使用次数</span><input name="usedCount" required min="0" type="number" defaultValue="0" /></label>
              <label><span>开始日期</span><input name="startDate" required type="date" defaultValue="2026-08-28" /></label>
              <label><span>到期日期</span><input name="endDate" required type="date" defaultValue="2027-08-27" /></label>
              <label className="full"><span>常用别名 · 帮助语音匹配</span><input name="aliases" placeholder="例如：铁馆、楼下健身房、撸铁" /></label>
            </div>
            <label className="toggle-row"><input type="checkbox" name="autoRenew" /><span /><div><strong>自动续费</strong><small>系统会在扣款前提醒你</small></div></label>
            <div className="modal-actions"><button type="button" onClick={() => setShowAddCard(false)}>取消</button><button type="submit">保存会员卡</button></div>
          </form>
        </section>
      </div>}
      {showEditCard && selectedCard && <div className="modal-backdrop" onMouseDown={(event) => { if (event.currentTarget === event.target) setShowEditCard(false); }}>
        <section className="modal" role="dialog" aria-modal="true" aria-labelledby="edit-title">
          <div className="modal-heading"><div><span>编辑会员</span><h2 id="edit-title">修正这张卡的信息</h2><p>修改后会立即同步到卡片、续费提醒和使用记录。</p></div><button onClick={() => setShowEditCard(false)} aria-label="关闭">×</button></div>
          <form onSubmit={editCard}>
            <div className="form-grid">
              <label><span>卡片名称</span><input name="name" required defaultValue={selectedCard.name} /></label>
              <label><span>品牌或商家</span><input name="provider" required defaultValue={selectedCard.provider} /></label>
              <label><span>会员类型</span><select name="category" defaultValue={selectedCard.category}><option>健身运动</option><option>内容会员</option><option>购物折扣</option><option>其他会员</option></select></label>
              <label><span>会员周期</span><select name="durationUnit" defaultValue={durationLabel(selectedCard.durationUnit)}><option>月</option><option>季度</option><option>半年</option><option>一年</option><option>两年</option><option>三年</option></select></label>
              <label><span>记录单位</span><select name="usageUnit" defaultValue={usageUnitLabel(selectedCard.usageUnit)}><option>次</option><option>天</option><option>会话</option><option>本</option><option>项目</option></select></label>
              <label><span>实际支付金额</span><input name="price" required min="0" step="0.01" type="number" defaultValue={selectedCard.price} /></label>
              <label><span>单次购买价格（可选）</span><input name="unitPrice" min="0" step="0.01" type="number" defaultValue={selectedCard.unitPrice || ""} placeholder="没有标准单次价格可留空" /></label>
              <label><span>已经使用数量</span><input name="usedCount" required min="0" type="number" defaultValue={selectedCard.usedCount} /></label>
              <label><span>开始日期</span><input name="startDate" required type="date" defaultValue={selectedCard.startDate} /></label>
              <label><span>到期日期</span><input name="endDate" required type="date" defaultValue={selectedCard.endDate} /></label>
              <label className="full"><span>常用别名 · 帮助语音匹配</span><input name="aliases" defaultValue={selectedCard.aliases.join("、")} placeholder="例如：铁馆、楼下健身房、撸铁" /></label>
            </div>
            <label className="toggle-row"><input type="checkbox" name="autoRenew" defaultChecked={selectedCard.autoRenew} /><span /><div><strong>自动续费</strong><small>系统会在扣款前提醒你</small></div></label>
            <div className="modal-actions"><button type="button" onClick={() => setShowEditCard(false)}>取消</button><button type="submit">保存修改</button></div>
          </form>
        </section>
      </div>}
    </div>
  );
}
