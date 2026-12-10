/**
 * Gera o código do widget para o app Scriptable (iPhone).
 * O usuário cola no Scriptable e escolhe o script num widget da tela inicial.
 */
export function buildScriptableWidget(origin: string, spaceId: string) {
  return `// House of Memories — widget para Scriptable (iPhone)
// Cole este código num script novo do Scriptable e adicione um widget
// do Scriptable na tela inicial escolhendo este script.
const ORIGIN = ${JSON.stringify(origin)}
const SPACE = ${JSON.stringify(spaceId)}

const family = config.widgetFamily || "large"
const limit = family === "small" ? 3 : family === "medium" ? 4 : 9

const w = new ListWidget()
const bg = new LinearGradient()
bg.colors = [new Color("#e0f2fe"), new Color("#eef2ff")]
bg.locations = [0, 1]
w.backgroundGradient = bg
w.setPadding(12, 14, 12, 14)
w.url = ORIGIN + "/?s=" + SPACE + "&action=calendar"

let data
try {
  data = await new Request(
    ORIGIN + "/api/widget?s=" + SPACE + "&limit=" + limit + "&undated=0",
  ).loadJSON()
} catch (e) {
  data = null
}

const head = w.addStack()
head.centerAlignContent()
const title = head.addText("Hoje")
title.font = Font.boldSystemFont(15)
title.textColor = new Color("#0f172a")
head.addSpacer()
if (data && data.counts) {
  const c = head.addText(
    data.counts.overdue > 0
      ? data.counts.overdue + " atrasada" + (data.counts.overdue > 1 ? "s" : "")
      : data.counts.today + " hoje",
  )
  c.font = Font.semiboldSystemFont(11)
  c.textColor = new Color(data.counts.overdue > 0 ? "#e11d48" : "#0369a1")
}
w.addSpacer(6)

if (!data || !data.items) {
  const t = w.addText("Sem conexão com o céu.")
  t.font = Font.systemFont(12)
  t.textColor = new Color("#64748b")
} else if (data.items.length === 0) {
  const t = w.addText("Nada marcado. Céu calmo ☁️")
  t.font = Font.systemFont(12)
  t.textColor = new Color("#64748b")
} else {
  for (const item of data.items) {
    const row = w.addStack()
    row.centerAlignContent()
    row.spacing = 6
    const dot = row.addText("●")
    dot.font = Font.systemFont(9)
    dot.textColor = new Color(item.color)
    const name = row.addText(item.title)
    name.font = Font.mediumSystemFont(12)
    name.textColor = new Color("#0f172a")
    name.lineLimit = 1
    if (family !== "small") {
      row.addSpacer()
      const when = row.addText(item.label)
      when.font = Font.systemFont(10)
      when.textColor = new Color(item.overdue ? "#e11d48" : "#475569")
    }
    w.addSpacer(4)
  }
}
w.addSpacer()
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000)

if (config.runsInWidget) {
  Script.setWidget(w)
} else {
  await w.presentLarge()
}
Script.complete()
`
}
