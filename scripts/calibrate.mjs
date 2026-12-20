// Подбор порога и TopK: та же модель SigLIP (q8), те же английские описания из БД,
// фото-запросы из docs/search_examples/ (ни одно не совпадает с фото карточек).
//   npm run calibrate            # бэкенд должен быть запущен
// Печатает матрицу сходства и для каждого порога — точность/полноту по ожидаемым совпадениям.
import { readdirSync } from "node:fs";
import { resolve } from "node:path";
import {
  AutoProcessor,
  AutoTokenizer,
  env,
  RawImage,
  SiglipTextModel,
  SiglipVisionModel,
} from "@huggingface/transformers";

const root = resolve(import.meta.dirname, "..");
const MODEL_ID = "Xenova/siglip-base-patch16-224";
const API = process.env.API_URL ?? "http://localhost:8000";

env.localModelPath = resolve(root, "public/models") + "/";
env.allowRemoteModels = !process.env.OFFLINE;

// Какие карточки (по имени фото в MinIO) должны найтись по каждому фото-запросу.
const EXPECTED = {
  amphorae: ["amphora"],
  bread: ["rye_bread", "wheat"],
  bull: ["cows"],
  dried_fish: ["stockfish"],
  kurgan: ["kurgan", "excavation", "grave"],
  lab: ["spectrometer"],
  mammoth: ["mammoth"],
  millet: ["millet"],
  rams: ["sheep"],
  seals: [], // нет подходящей карточки: проверка, что порог отсекает «шум»
};

const cosine = (a, b) => {
  let dot = 0, na = 0, nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  return dot / Math.sqrt(na * nb);
};

const { data } = await (await fetch(`${API}/services/clip-candidates`)).json();
const cards = data.map((item) => ({ ...item, slug: item.image_url.match(/clip\/(\w+)\.jpg/)?.[1] ?? `id${item.id}` }));

const options = { device: "cpu", dtype: "q8" };
const tokenizer = await AutoTokenizer.from_pretrained(MODEL_ID);
const processor = await AutoProcessor.from_pretrained(MODEL_ID);
const textModel = await SiglipTextModel.from_pretrained(MODEL_ID, options);
const visionModel = await SiglipVisionModel.from_pretrained(MODEL_ID, options);

const textInputs = tokenizer(cards.map((card) => card.description_en), { padding: "max_length", truncation: true });
const { pooler_output: textOut } = await textModel(textInputs);
const textVectors = cards.map((_, i) => Array.from(textOut.data.subarray(i * 768, (i + 1) * 768)));

const dir = resolve(root, "docs/search_examples");
const rows = [];
for (const file of readdirSync(dir).filter((name) => name.endsWith(".jpg")).sort()) {
  const query = file.slice(0, -4);
  const image = await RawImage.read(resolve(dir, file));
  const { pooler_output } = await visionModel(await processor(image));
  const vector = Array.from(pooler_output.data);
  const scores = cards
    .map((card, i) => ({ slug: card.slug, score: cosine(vector, textVectors[i]) }))
    .sort((a, b) => b.score - a.score);
  rows.push({ query, scores, expected: EXPECTED[query] ?? [] });
  console.log(
    `${query.padEnd(11)} ` +
      scores.slice(0, 5).map(({ slug, score }) => `${(EXPECTED[query] ?? []).includes(slug) ? "✓" : " "}${slug} ${score.toFixed(3)}`).join("  "),
  );
}

const relevant = rows.flatMap((row) => row.scores.filter((s) => row.expected.includes(s.slug)).map((s) => s.score));
const irrelevant = rows.flatMap((row) => row.scores.filter((s) => !row.expected.includes(s.slug)).map((s) => s.score));
const stat = (values) => `min ${Math.min(...values).toFixed(3)} · max ${Math.max(...values).toFixed(3)} · avg ${(values.reduce((a, b) => a + b, 0) / values.length).toFixed(3)}`;
console.log(`\nподходящие пары:   ${stat(relevant)}\nнеподходящие пары: ${stat(irrelevant)}`);
for (const t of [0.05, 0.06, 0.08]) {
  const share = (values) => ((values.filter((v) => v >= t).length / values.length) * 100).toFixed(0);
  console.log(`порог ${t.toFixed(2)}: проходят ${share(relevant)} % подходящих и ${share(irrelevant)} % неподходящих пар`);
}
console.log("");

console.log("порог  TopK  найдено  верных  точность  полнота");
for (const topK of [3, 4, 5]) {
  for (let threshold = 0.05; threshold <= 0.121; threshold += 0.01) {
    let found = 0, correct = 0;
    const total = rows.reduce((sum, row) => sum + row.expected.length, 0);
    for (const row of rows) {
      const hits = row.scores.filter((s) => s.score >= threshold).slice(0, topK);
      found += hits.length;
      correct += hits.filter((s) => row.expected.includes(s.slug)).length;
    }
    console.log(
      `${threshold.toFixed(2)}   ${String(topK).padStart(4)}  ${String(found).padStart(7)}  ${String(correct).padStart(6)}  ${(found ? correct / found : 0).toFixed(2).padStart(8)}  ${(correct / total).toFixed(2).padStart(7)}`,
    );
  }
}
